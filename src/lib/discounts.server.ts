import type { DiscountQuote, SubscriptionPlan } from "@/lib/billing.types";
import { calculateDiscountAmount } from "@/lib/billing.rules";

export async function calculateDiscountForUser(
  plan: SubscriptionPlan,
  userId: string,
  rawCode: string,
): Promise<DiscountQuote> {
  const code = rawCode.trim().toUpperCase();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: discount } = await supabaseAdmin
    .from("discount_codes")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  const invalid = (message: string): DiscountQuote => ({
    valid: false,
    code,
    originalCents: plan.price_cents,
    discountCents: 0,
    finalCents: plan.price_cents,
    currency: plan.currency,
    message,
  });
  const now = Date.now();
  if (!discount || !discount.active) return invalid("This discount code is not active.");
  if (discount.starts_at && new Date(discount.starts_at).getTime() > now) return invalid("This discount is not available yet.");
  if (discount.expires_at && new Date(discount.expires_at).getTime() <= now) return invalid("This discount has expired.");
  if (plan.price_cents < discount.minimum_amount_cents) return invalid("This plan does not meet the minimum purchase amount.");
  if (discount.discount_type === "fixed" && discount.currency && discount.currency.toLowerCase() !== plan.currency.toLowerCase()) {
    return invalid("This discount uses a different currency.");
  }

  const [{ data: applicable }, { count: totalRedemptions }, { count: userRedemptions }] = await Promise.all([
    supabaseAdmin.from("discount_code_plans").select("plan_id").eq("discount_code_id", discount.id),
    supabaseAdmin
      .from("discount_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("discount_code_id", discount.id)
      .in("status", ["pending", "redeemed"]),
    supabaseAdmin
      .from("discount_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("discount_code_id", discount.id)
      .eq("user_id", userId)
      .in("status", ["pending", "redeemed"]),
  ]);
  if ((applicable ?? []).length > 0 && !(applicable ?? []).some((row) => row.plan_id === plan.id)) {
    return invalid("This code does not apply to the selected plan.");
  }
  if (discount.usage_limit != null && (totalRedemptions ?? 0) >= discount.usage_limit) {
    return invalid("This discount has reached its usage limit.");
  }
  if ((userRedemptions ?? 0) >= discount.per_user_limit) return invalid("You have already used this discount.");

  const discountCents = calculateDiscountAmount(plan.price_cents, {
    type: discount.discount_type as "percentage" | "fixed",
    percentage: discount.percentage,
    amountCents: discount.amount_cents,
  });
  return {
    valid: true,
    code,
    originalCents: plan.price_cents,
    discountCents,
    finalCents: plan.price_cents - discountCents,
    currency: plan.currency,
    message: `${code} applied.`,
  };
}
