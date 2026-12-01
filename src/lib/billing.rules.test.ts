import { describe, expect, it } from "vitest";
import { calculateDiscountAmount, FREE_DEMO_SECONDS, hasSubscriptionAccess, remainingDemoSeconds } from "./billing.rules";
import { UnconfiguredRewardedAdProvider } from "./rewarded-ads";

describe("free demo allowance", () => {
  it("gives each user exactly one hour", () => {
    expect(FREE_DEMO_SECONDS).toBe(3600);
    expect(remainingDemoSeconds(0)).toBe(3600);
  });

  it("does not restore time when the same persisted counters are read again", () => {
    expect(remainingDemoSeconds(1200)).toBe(2400);
    expect(remainingDemoSeconds(1200)).toBe(2400);
  });

  it("prevents usage after the free hour is exhausted", () => {
    expect(remainingDemoSeconds(3600)).toBe(0);
    expect(remainingDemoSeconds(5400)).toBe(0);
  });

  it("adds only verified extension seconds", () => {
    expect(remainingDemoSeconds(3600, 900)).toBe(900);
  });
});

describe("subscription access", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  it("allows active and trialing subscriptions", () => {
    expect(hasSubscriptionAccess("active", "2027-01-01T00:00:00Z", now)).toBe(true);
    expect(hasSubscriptionAccess("trialing", "2027-01-01T00:00:00Z", now)).toBe(true);
  });

  it("keeps cancelled access until the paid period ends, then revokes it", () => {
    expect(hasSubscriptionAccess("cancelled", "2026-12-15T00:00:00Z", now)).toBe(true);
    expect(hasSubscriptionAccess("cancelled", "2026-11-15T00:00:00Z", now)).toBe(false);
  });

  it("handles failed payments with a bounded retry grace period", () => {
    expect(hasSubscriptionAccess("past_due", "2026-12-15T00:00:00Z", now)).toBe(true);
    expect(hasSubscriptionAccess("past_due", "2026-11-15T00:00:00Z", now)).toBe(false);
  });

  it("requires an actual paid-period end for cancelled and failed-payment grace", () => {
    expect(hasSubscriptionAccess("cancelled", null, now)).toBe(false);
    expect(hasSubscriptionAccess("past_due", null, now)).toBe(false);
    expect(hasSubscriptionAccess("active", "not-a-date", now)).toBe(false);
  });
});

describe("server discount arithmetic", () => {
  it("applies SAVE20 to the $2 monthly price as a 40-cent discount", () => {
    expect(calculateDiscountAmount(200, { type: "percentage", percentage: 20 })).toBe(40);
    expect(200 - calculateDiscountAmount(200, { type: "percentage", percentage: 20 })).toBe(160);
  });

  it("never makes a fixed-discount checkout negative", () => {
    expect(calculateDiscountAmount(200, { type: "fixed", amountCents: 500 })).toBe(200);
  });
});

describe("rewarded ad safety", () => {
  it("cannot grant time from an unconfigured provider button", async () => {
    const provider = new UnconfiguredRewardedAdProvider();
    expect(provider.isAvailable()).toBe(false);
    await expect(provider.presentRewardedAd()).rejects.toThrow("No time has been added");
  });
});
