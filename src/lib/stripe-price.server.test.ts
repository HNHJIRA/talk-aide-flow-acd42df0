import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { replaceLinkedPrice } from "./stripe-price.server";

describe("linked price replacement", () => {
  it.each([["pro_monthly", 200, "month"], ["pro_annual", 1200, "year"]] as const)("transfers %s without changing subscribers", async (lookupKey, priceCents, interval) => {
    const create = vi.fn().mockResolvedValue({ id: "new-price" });
    const subscriptionUpdate = vi.fn();
    const stripe = { prices: { list: vi.fn().mockResolvedValue({ data: [{ id: "old-price", product: "product", metadata: {}, tax_behavior: "exclusive" }] }), create }, products: { retrieve: vi.fn().mockResolvedValue({ name: "Pro" }) }, subscriptions: { update: subscriptionUpdate } };
    await replaceLinkedPrice(stripe as unknown as Stripe, { lookupKey, priceCents, currency: "usd", interval, intervalCount: 1 });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ unit_amount: priceCents, lookup_key: lookupKey, transfer_lookup_key: true, recurring: { interval, interval_count: 1 } }));
    expect(subscriptionUpdate).not.toHaveBeenCalled();
  });
});
