import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type Stripe from "stripe";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createStripeClient, getStripeErrorMessage, type StripeEnv } from "@/lib/stripe.server";
import { calculateDiscountForUser } from "@/lib/discounts.server";
import { normalizeFeatures, type SubscriptionPlan } from "@/lib/billing.types";
import { hasSubscriptionAccess } from "@/lib/billing.rules";

async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  options: { email?: string; userId?: string },
): Promise<string> {
  if (options.userId && !/^[a-zA-Z0-9_-]+$/.test(options.userId)) throw new Error("Invalid userId");
  if (options.userId) {
    const found = await stripe.customers.search({ query: `metadata['userId']:'${options.userId}'`, limit: 1 });
    if (found.data[0]) return found.data[0].id;
  }
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    const customer = existing.data[0];
    if (customer) {
      if (options.userId && customer.metadata?.["userId"] !== options.userId) {
        await stripe.customers.update(customer.id, { metadata: { ...customer.metadata, userId: options.userId } });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email ? { email: options.email } : {}),
    ...(options.userId ? { metadata: { userId: options.userId } } : {}),
  });
  return created.id;
}

type PaymentResult = { clientSecret: string } | { error: string };

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      planId: z.string().uuid(),
      discountCode: z.string().trim().max(60).optional(),
      returnUrl: z.string().url().max(1200),
      environment: z.enum(["sandbox", "live"]),
    }).parse(input),
  )
  .handler(async ({ data, context }): Promise<PaymentResult> => {
    try {
      const { data: planRow } = await context.supabase
        .from("subscription_plans")
        .select("*")
        .eq("id", data.planId)
        .eq("status", "active")
        .maybeSingle();
      const configuredPriceId = planRow?.stripe_price_id;
      if (!planRow || !configuredPriceId) throw new Error("This plan is not configured for checkout.");
      const { data: existing } = await context.supabase
        .from("subscriptions")
        .select("id, status, current_period_end")
        .eq("user_id", context.userId)
        .eq("plan_id", data.planId)
        .eq("environment", data.environment)
        .in("status", ["active", "trialing", "past_due", "cancelled"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existing && hasSubscriptionAccess(existing.status, existing.current_period_end)) {
        throw new Error("You already subscribe to this plan. Manage it from Billing.");
      }

      const plan: SubscriptionPlan = {
        id: planRow.id,
        name: planRow.name,
        description: planRow.description,
        interval_unit: planRow.interval_unit as SubscriptionPlan["interval_unit"],
        interval_count: planRow.interval_count,
        price_cents: planRow.price_cents,
        currency: planRow.currency,
        features: normalizeFeatures(planRow.features),
        usage_limit_seconds: planRow.usage_limit_seconds,
        session_limit: planRow.session_limit,
        session_duration_limit_seconds: planRow.session_duration_limit_seconds,
        status: planRow.status as SubscriptionPlan["status"],
        display_order: planRow.display_order,
        is_recommended: planRow.is_recommended,
        stripe_price_id: configuredPriceId,
        stripe_product_id: planRow.stripe_product_id,
      };
      const quote = data.discountCode
        ? await calculateDiscountForUser(plan, context.userId, data.discountCode)
        : null;
      if (quote && !quote.valid) throw new Error(quote.message);

      const stripe = createStripeClient(data.environment);
      const prices = await stripe.prices.list({ lookup_keys: [configuredPriceId] });
      const stripePrice = prices.data[0];
      if (!stripePrice || stripePrice.type !== "recurring") throw new Error("Subscription price not found.");
      const { data: auth } = await context.supabase.auth.getUser();
      const customerId = await resolveOrCreateCustomer(stripe, {
        ...(auth.user?.email ? { email: auth.user.email } : {}),
        userId: context.userId,
      });
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("stripe_customers").upsert(
        { user_id: context.userId, stripe_customer_id: customerId, environment: data.environment },
        { onConflict: "user_id,environment" },
      );

      let discounts: Stripe.Checkout.SessionCreateParams["discounts"];
      if (quote?.valid && quote.discountCents > 0) {
        const { data: discount } = await supabaseAdmin
          .from("discount_codes")
          .select("discount_type, percentage, amount_cents, currency")
          .eq("code", quote.code)
          .single();
        if (!discount) throw new Error("The discount code could not be revalidated.");
        const coupon = await stripe.coupons.create(
          discount.discount_type === "percentage"
            ? { percent_off: Number(discount.percentage), duration: "once", name: quote.code }
            : {
                amount_off: Number(discount.amount_cents),
                currency: discount.currency ?? plan.currency,
                duration: "once",
                name: quote.code,
              },
        );
        discounts = [{ coupon: coupon.id }];
      }

      const checkoutParams: Stripe.Checkout.SessionCreateParams & { managed_payments: { enabled: boolean } } = {
        line_items: [{ price: stripePrice.id, quantity: 1 }],
        mode: "subscription",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        managed_payments: { enabled: true },
        metadata: {
          userId: context.userId,
          planId: plan.id,
          discountCode: quote?.valid ? quote.code : "",
          discountCents: String(quote?.discountCents ?? 0),
          managed_payments: "true",
        },
        subscription_data: { metadata: { userId: context.userId, planId: plan.id } },
        ...(discounts ? { discounts } : {}),
      };
      const session = await stripe.checkout.sessions.create(checkoutParams);
      if (!session.client_secret) throw new Error("Checkout did not return a client secret.");
      return { clientSecret: session.client_secret };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });

type PortalResult = { url: string } | { error: string };

export const createPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ returnUrl: z.string().url().max(1200), environment: z.enum(["sandbox", "live"]) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<PortalResult> => {
    try {
      const { data: customer } = await context.supabase
        .from("stripe_customers")
        .select("stripe_customer_id")
        .eq("user_id", context.userId)
        .eq("environment", data.environment)
        .maybeSingle();
      if (!customer?.stripe_customer_id) throw new Error("No billing account found yet.");
      const stripe = createStripeClient(data.environment);
      const portal = await stripe.billingPortal.sessions.create({
        customer: customer.stripe_customer_id,
        return_url: data.returnUrl,
      });
      return { url: portal.url };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });

export type { StripeEnv };
