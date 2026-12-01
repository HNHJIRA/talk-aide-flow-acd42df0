import { describe, expect, it } from "vitest";
import { checkoutCanFulfill, eventMatchesEnvironment, invoiceSubscriptionId } from "./payment-events";

describe("Stripe event rules", () => {
  it("links dahlia invoices to their subscription", () => {
    expect(invoiceSubscriptionId({ parent: { subscription_details: { subscription: "sub_new" } }, subscription: "sub_old" })).toBe("sub_new");
  });
  it("retains legacy invoice linkage", () => {
    expect(invoiceSubscriptionId({ subscription: { id: "sub_legacy" } })).toBe("sub_legacy");
  });
  it("rejects cross-environment signed events", () => {
    expect(eventMatchesEnvironment(false, "live")).toBe(false);
    expect(eventMatchesEnvironment(true, "sandbox")).toBe(false);
    expect(eventMatchesEnvironment(false, "sandbox")).toBe(true);
  });
  it("never fulfills unpaid or unknown checkout states", () => {
    expect(checkoutCanFulfill("unpaid")).toBe(false);
    expect(checkoutCanFulfill(null)).toBe(false);
    expect(checkoutCanFulfill("paid")).toBe(true);
    expect(checkoutCanFulfill("no_payment_required")).toBe(true);
  });
});
