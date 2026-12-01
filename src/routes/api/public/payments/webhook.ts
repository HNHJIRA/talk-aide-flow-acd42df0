import { createFileRoute } from "@tanstack/react-router";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { verifyWebhook, type StripeEnv } from "@/lib/stripe.server";

interface PaymentObject {
  id: string;
  customer?: string | { id: string } | null;
  subscription?: string | { id: string } | null;
  metadata?: Record<string, string>;
  items?: { data: Array<{
    current_period_start?: number;
    current_period_end?: number;
    price?: {
      id?: string;
      lookup_key?: string;
      metadata?: Record<string, string>;
      product?: string;
      unit_amount?: number;
      currency?: string;
      recurring?: { interval?: string; interval_count?: number };
    };
  }> };
  current_period_start?: number;
  current_period_end?: number;
  status?: string;
  cancel_at_period_end?: boolean;
  canceled_at?: number;
  payment_status?: string;
  amount_paid?: number;
  amount_due?: number;
  currency?: string;
  created?: number;
}
let _supabase: SupabaseClient<Database> | null = null;

function getSupabase() {
  if (!_supabase) {
    _supabase = createClient<Database>(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_SERVICE_ROLE_KEY"]!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
  return _supabase;
}

function isoFromUnix(value: unknown): string | null {
  return typeof value === "number" && value > 0 ? new Date(value * 1000).toISOString() : null;
}

async function userForCustomer(customerId: string | null): Promise<string | null> {
  if (!customerId) return null;
  const { data } = await getSupabase()
    .from("stripe_customers")
    .select("user_id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data?.user_id ?? null;
}

async function handleSubscription(subscription: PaymentObject, env: StripeEnv) {
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id ?? null;
  const userId = subscription.metadata?.["userId"] ?? (await userForCustomer(customerId));
  if (!userId) throw new Error("Subscription has no linked user");
  const item = subscription.items?.data?.[0];
  const price = item?.price;
  const priceId = price?.lookup_key ?? price?.metadata?.["lovable_external_id"] ?? price?.id ?? null;
  let planId = subscription.metadata?.["planId"] ?? null;
  if (!planId && priceId) {
    const { data: plan } = await getSupabase()
      .from("subscription_plans")
      .select("id")
      .eq("stripe_price_id", priceId)
      .maybeSingle();
    planId = plan?.id ?? null;
  }
  const periodStart = item?.current_period_start ?? subscription.current_period_start;
  const periodEnd = item?.current_period_end ?? subscription.current_period_end;
  const status = subscription.status === "canceled" ? "cancelled" : subscription.status ?? "incomplete";
  const { error } = await getSupabase().from("subscriptions").upsert(
    {
      user_id: userId,
      plan_id: planId,
      stripe_subscription_id: subscription.id,
      stripe_customer_id: customerId,
      product_id: price?.product ?? null,
      price_id: priceId,
      status,
      price_cents: Number(price?.unit_amount ?? 0),
      currency: price?.currency ?? "usd",
      interval_unit: price?.recurring?.interval ?? "month",
      interval_count: Number(price?.recurring?.interval_count ?? 1),
      current_period_start: isoFromUnix(periodStart),
      current_period_end: isoFromUnix(periodEnd),
      cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
      cancelled_at: isoFromUnix(subscription.canceled_at),
      environment: env,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  if (error) throw error;
  if (customerId) {
    await getSupabase().from("stripe_customers").upsert(
      { user_id: userId, stripe_customer_id: customerId },
      { onConflict: "user_id" },
    );
  }
}

async function recordDiscountRedemption(session: PaymentObject) {
  const code = session.metadata?.["discountCode"];
  const userId = session.metadata?.["userId"];
  if (!code || !userId || session.payment_status === "unpaid") return;
  const { data: discount } = await getSupabase()
    .from("discount_codes")
    .select("id")
    .eq("code", code)
    .maybeSingle();
  if (!discount) return;
  await getSupabase().from("discount_redemptions").upsert(
    {
      discount_code_id: discount.id,
      user_id: userId,
      checkout_session_id: session.id,
      amount_cents: Number(session.metadata?.["discountCents"] ?? 0),
      status: "redeemed",
    },
    { onConflict: "checkout_session_id" },
  );
}

async function recordInvoice(eventId: string, invoice: PaymentObject, paid: boolean) {
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id ?? null;
  const userId = await userForCustomer(customerId);
  if (!userId) return;
  const stripeSubscriptionId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id ?? null;
  const { data: subscription } = stripeSubscriptionId
    ? await getSupabase().from("subscriptions").select("id").eq("stripe_subscription_id", stripeSubscriptionId).maybeSingle()
    : { data: null };
  const { error } = await getSupabase().from("billing_events").upsert(
    {
      user_id: userId,
      subscription_id: subscription?.id ?? null,
      stripe_event_id: eventId,
      event_type: paid ? "invoice.paid" : "invoice.payment_failed",
      status: paid ? "paid" : "failed",
      amount_cents: Number(paid ? invoice.amount_paid : invoice.amount_due ?? 0),
      currency: invoice.currency ?? "usd",
      occurred_at: isoFromUnix(invoice.created) ?? new Date().toISOString(),
      metadata: { invoiceId: invoice.id },
    },
    { onConflict: "stripe_event_id" },
  );
  if (error) throw error;
  if (!paid && stripeSubscriptionId) {
    await getSupabase()
      .from("subscriptions")
      .update({ status: "past_due", updated_at: new Date().toISOString() })
      .eq("stripe_subscription_id", stripeSubscriptionId);
  }
}

async function handleWebhook(request: Request, env: StripeEnv) {
  const event = await verifyWebhook(request, env);
  const db = getSupabase();
  const { error: claimError } = await db.from("stripe_webhook_events").insert({
    event_id: event.id,
    event_type: event.type,
    metadata: { environment: env },
  });
  if (claimError) {
    if (claimError.code === "23505") return { duplicate: true };
    throw claimError;
  }

  try {
    const object = event.data.object as PaymentObject;
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await handleSubscription(object, env);
        break;
      case "customer.subscription.deleted":
        await handleSubscription(object, env);
        break;
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await recordDiscountRedemption(object);
        break;
      case "invoice.paid":
        await recordInvoice(event.id, object, true);
        break;
      case "invoice.payment_failed":
        await recordInvoice(event.id, object, false);
        break;
      default:
        break;
    }
    return { duplicate: false };
  } catch (error) {
    await db.from("stripe_webhook_events").delete().eq("event_id", event.id);
    throw error;
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          return Response.json({ received: true, ignored: "invalid env" });
        }
        try {
          const result = await handleWebhook(request, rawEnv);
          return Response.json({ received: true, ...result });
        } catch (error) {
          console.error("Payment webhook error", error);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
