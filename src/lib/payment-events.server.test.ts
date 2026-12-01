import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { processPaymentEvent } from "./payment-events.server";

const subscription = { id: "sub_fixture", customer: "cus_fixture", metadata: { userId: "user", planId: "plan" }, status: "active", canceled_at: null, cancel_at_period_end: false,
  items: { data: [{ current_period_start: 100, current_period_end: 200, price: { id: "price_old", product: "prod", lookup_key: null, metadata: { lovable_external_id: "pro_monthly" }, unit_amount: 200, currency: "usd", recurring: { interval: "month", interval_count: 1 } } }] } };
function setup(existing = false) {
  const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: existing ? { event_id: "evt" } : null, error: null }) };
  const db = { from: vi.fn().mockReturnValue(query), rpc: vi.fn().mockResolvedValue({ data: { duplicate: false }, error: null }) };
  const stripe = { subscriptions: { retrieve: vi.fn().mockResolvedValue(subscription) }, invoices: { retrieve: vi.fn().mockResolvedValue({ id: "in_fixture", customer: "cus_fixture", parent: { subscription_details: { subscription: "sub_fixture" } }, status: "paid", amount_paid: 200, amount_due: 200, currency: "usd" }) }, checkout: { sessions: { retrieve: vi.fn() } } };
  return { db, stripe };
}
const event = (type: string) => ({ id: "evt_fixture", type, livemode: false, created: 100, data: { object: { id: "in_fixture" } } }) as Stripe.Event;

describe("signed event processor", () => {
  it("reconciles an old failed invoice against current paid state and links its subscription", async () => {
    const { db, stripe } = setup();
    await processPaymentEvent(event("invoice.payment_failed"), "sandbox", stripe as unknown as Stripe, db as unknown as SupabaseClient<Database>);
    expect(stripe.subscriptions.retrieve).toHaveBeenCalledWith("sub_fixture");
    expect(db.rpc).toHaveBeenCalledWith("apply_verified_payment_event", expect.objectContaining({ p_environment: "sandbox", p_invoice: expect.objectContaining({ status: "paid", stripe_invoice_id: "in_fixture" }), p_subscription: expect.objectContaining({ status: "active", price_id: "pro_monthly", price_cents: 200 }) }));
  });
  it("skips only fully committed duplicate receipts", async () => {
    const { db, stripe } = setup(true);
    expect(await processPaymentEvent(event("invoice.paid"), "sandbox", stripe as unknown as Stripe, db as unknown as SupabaseClient<Database>)).toEqual({ duplicate: true });
    expect(db.rpc).not.toHaveBeenCalled();
    expect(stripe.invoices.retrieve).not.toHaveBeenCalled();
  });
  it("does not commit a receipt when the provider read fails", async () => {
    const { db, stripe } = setup(); stripe.invoices.retrieve.mockRejectedValue(new Error("provider unavailable"));
    await expect(processPaymentEvent(event("invoice.paid"), "sandbox", stripe as unknown as Stripe, db as unknown as SupabaseClient<Database>)).rejects.toThrow("provider unavailable");
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it("surfaces atomic database failure for retry", async () => {
    const { db, stripe } = setup(); db.rpc.mockResolvedValue({ data: null, error: { message: "transaction failed" } } as never);
    await expect(processPaymentEvent(event("invoice.paid"), "sandbox", stripe as unknown as Stripe, db as unknown as SupabaseClient<Database>)).rejects.toMatchObject({ message: "transaction failed" });
  });
  it("rejects the wrong environment before reading or writing", async () => {
    const { db, stripe } = setup();
    await expect(processPaymentEvent(event("invoice.paid"), "live", stripe as unknown as Stripe, db as unknown as SupabaseClient<Database>)).rejects.toThrow("environment mismatch");
    expect(db.from).not.toHaveBeenCalled();
  });
});
