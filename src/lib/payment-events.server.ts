import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { checkoutCanFulfill, eventMatchesEnvironment, invoiceSubscriptionId } from "@/lib/payment-events";

const idOf = (value: string | { id: string } | null) => typeof value === "string" ? value : value?.id ?? null;
const iso = (value: number | null | undefined) => value ? new Date(value * 1000).toISOString() : null;

/** Fetch current Stripe state, then atomically write all effects and the completed receipt. */
export async function processPaymentEvent(event: Stripe.Event, environment: "sandbox" | "live", stripe: Stripe, db: SupabaseClient<Database>) {
  if (!eventMatchesEnvironment(event.livemode, environment)) throw new Error("Stripe event environment mismatch");
  const { data: existing, error: receiptError } = await db.from("stripe_webhook_events").select("event_id")
    .eq("event_id", event.id).eq("environment", environment).maybeSingle();
  if (receiptError) throw receiptError;
  if (existing) return { duplicate: true };
  const snapshotMs = Date.now();
  let subscriptionRow: Json | null = null;
  let invoiceRow: Json | null = null;
  let discountRow: Json | null = null;
  let subscriptionId: string | null = null;
  let invoice: Stripe.Invoice | null = null;
  if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") subscriptionId = event.data.object.id;
  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    invoice = await stripe.invoices.retrieve(event.data.object.id);
    subscriptionId = invoiceSubscriptionId(invoice);
  }
  let userId: string | null = null;
  if (subscriptionId) {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const customerId = idOf(subscription.customer);
    userId = subscription.metadata["userId"] ?? null;
    if (!userId && customerId) {
      const customer = await stripe.customers.retrieve(customerId);
      if (!customer.deleted) userId = customer.metadata["userId"] ?? null;
    }
    if (!userId || !customerId) throw new Error("Subscription has no linked user/customer");
    const item = subscription.items.data[0];
    if (!item) throw new Error("Subscription has no price");
    const price = item.price;
    const lookupKey = price.lookup_key ?? price.metadata["lovable_external_id"] ?? price.id;
    let planId = subscription.metadata["planId"] ?? null;
    if (!planId) {
      const { data: plan, error } = await db.from("subscription_plans").select("id").eq("stripe_price_id", lookupKey).maybeSingle();
      if (error) throw error;
      planId = plan?.id ?? null;
    }
    const legacy = subscription as Stripe.Subscription & { current_period_start?: number; current_period_end?: number };
    subscriptionRow = {
      user_id: userId, plan_id: planId, stripe_subscription_id: subscription.id, stripe_customer_id: customerId,
      product_id: idOf(price.product), price_id: lookupKey,
      status: subscription.status === "canceled" ? "cancelled" : subscription.status,
      price_cents: price.unit_amount ?? 0, currency: price.currency,
      interval_unit: price.recurring?.interval ?? "month", interval_count: price.recurring?.interval_count ?? 1,
      current_period_start: iso(item.current_period_start ?? legacy.current_period_start),
      current_period_end: iso(item.current_period_end ?? legacy.current_period_end),
      cancel_at_period_end: subscription.cancel_at_period_end, cancelled_at: iso(subscription.canceled_at),
    };
  }
  if (invoice) {
    if (!userId) {
      const customerId = idOf(invoice.customer);
      if (customerId) {
        const customer = await stripe.customers.retrieve(customerId);
        if (!customer.deleted) userId = customer.metadata["userId"] ?? null;
      }
    }
    if (!userId) throw new Error("Invoice has no linked user");
    // Current invoice state prevents an old failure from undoing a settled payment.
    const paid = invoice.status === "paid";
    invoiceRow = { user_id: userId, stripe_invoice_id: invoice.id,
      event_type: paid ? "invoice.paid" : "invoice.payment_failed", status: paid ? "paid" : "failed",
      amount_cents: paid ? invoice.amount_paid : invoice.amount_due, currency: invoice.currency,
      occurred_at: iso(event.created), metadata: { invoiceId: invoice.id },
    };
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = await stripe.checkout.sessions.retrieve(event.data.object.id);
    const code = session.metadata?.["discountCode"];
    const linkedUser = session.metadata?.["userId"];
    if (code && linkedUser && checkoutCanFulfill(session.payment_status)) discountRow = {
      code, user_id: linkedUser, checkout_session_id: session.id, amount_cents: Number(session.metadata?.["discountCents"] ?? 0),
    };
  }
  const { data, error } = await db.rpc("apply_verified_payment_event", {
    p_event_id: event.id, p_event_type: event.type, p_environment: environment, p_snapshot_ms: snapshotMs,
    p_subscription: subscriptionRow, p_invoice: invoiceRow, p_discount: discountRow,
  });
  if (error) throw error;
  return data;
}