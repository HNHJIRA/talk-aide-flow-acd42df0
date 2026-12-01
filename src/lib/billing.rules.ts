export const FREE_DEMO_SECONDS = 3600;

export function remainingDemoSeconds(consumedSeconds: number, extensionSeconds = 0, totalSeconds = FREE_DEMO_SECONDS): number {
  return Math.max(0, totalSeconds + Math.max(0, extensionSeconds) - Math.max(0, consumedSeconds));
}

export function hasSubscriptionAccess(status: string, currentPeriodEnd: string | null, now = new Date()): boolean {
  if (currentPeriodEnd && (!Number.isFinite(new Date(currentPeriodEnd).getTime()) || new Date(currentPeriodEnd).getTime() <= now.getTime())) return false;
  if (["past_due", "cancelled"].includes(status) && !currentPeriodEnd) return false;
  return ["active", "trialing", "past_due", "cancelled"].includes(status);
}

export function calculateDiscountAmount(
  priceCents: number,
  discount: { type: "percentage" | "fixed"; percentage?: number | null; amountCents?: number | null },
): number {
  const raw = discount.type === "percentage"
    ? Math.round(priceCents * Number(discount.percentage ?? 0) / 100)
    : Number(discount.amountCents ?? 0);
  return Math.min(Math.max(0, priceCents), Math.max(0, raw));
}
