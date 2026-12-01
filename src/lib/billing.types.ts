export type BillingIntervalUnit = "day" | "week" | "month" | "year";
export type PlanStatus = "draft" | "active" | "inactive" | "archived";

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string | null;
  interval_unit: BillingIntervalUnit;
  interval_count: number;
  price_cents: number;
  currency: string;
  features: string[];
  usage_limit_seconds: number | null;
  session_limit: number | null;
  session_duration_limit_seconds: number | null;
  status: PlanStatus;
  display_order: number;
  is_recommended: boolean;
  stripe_price_id: string | null;
  stripe_product_id: string | null;
}

export interface UserSubscription {
  id: string;
  plan_id: string | null;
  status: string;
  price_cents: number;
  currency: string;
  interval_unit: BillingIntervalUnit;
  interval_count: number;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  cancelled_at: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  plan: SubscriptionPlan | null;
}

export interface BillingEvent {
  id: string;
  event_type: string;
  status: string;
  amount_cents: number;
  currency: string;
  occurred_at: string;
}

export interface BusinessSnapshot {
  plan: UserSubscription | null;
  demo: {
    totalSeconds: number;
    consumedSeconds: number;
    extensionSeconds: number;
    remainingSeconds: number;
  };
  accountStatus: "active" | "suspended";
  extensionsReceived: number;
  billingEvents: BillingEvent[];
  currentPeriodSeconds: number;
}

export interface DiscountQuote {
  valid: boolean;
  code: string;
  originalCents: number;
  discountCents: number;
  finalCents: number;
  currency: string;
  message: string;
}

export interface UsageResult {
  allowed: boolean;
  accessType?: "demo" | "free" | "paid";
  remainingSeconds: number;
  accountedSeconds: number;
  consumedNow?: number;
  exhausted?: boolean;
}

export function formatMoney(cents: number, currency = "usd"): string {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function formatInterval(unit: BillingIntervalUnit, count = 1): string {
  const label = unit === "day" ? "day" : unit === "week" ? "week" : unit === "month" ? "month" : "year";
  return count === 1 ? label : `${count} ${label}s`;
}

export function normalizeFeatures(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((feature): feature is string => typeof feature === "string") : [];
}
