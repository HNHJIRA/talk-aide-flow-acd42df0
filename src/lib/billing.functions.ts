import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import {
  normalizeFeatures,
  type BusinessSnapshot,
  type DiscountQuote,
  type SubscriptionPlan,
  type UsageResult,
  type UserSubscription,
} from "@/lib/billing.types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function mapPlan(row: Record<string, unknown>): SubscriptionPlan {
  return {
    id: String(row["id"]),
    name: String(row["name"]),
    description: typeof row["description"] === "string" ? row["description"] : null,
    interval_unit: row["interval_unit"] as SubscriptionPlan["interval_unit"],
    interval_count: Number(row["interval_count"]),
    price_cents: Number(row["price_cents"]),
    currency: String(row["currency"]),
    features: normalizeFeatures(row["features"]),
    usage_limit_seconds: row["usage_limit_seconds"] == null ? null : Number(row["usage_limit_seconds"]),
    session_limit: row["session_limit"] == null ? null : Number(row["session_limit"]),
    session_duration_limit_seconds:
      row["session_duration_limit_seconds"] == null ? null : Number(row["session_duration_limit_seconds"]),
    status: row["status"] as SubscriptionPlan["status"],
    display_order: Number(row["display_order"]),
    is_recommended: Boolean(row["is_recommended"]),
    stripe_price_id: typeof row["stripe_price_id"] === "string" ? row["stripe_price_id"] : null,
    stripe_product_id: typeof row["stripe_product_id"] === "string" ? row["stripe_product_id"] : null,
  };
}

function mapSubscription(row: Record<string, unknown> | null): UserSubscription | null {
  if (!row) return null;
  const plan = row["plan"] && typeof row["plan"] === "object" ? mapPlan(row["plan"] as Record<string, unknown>) : null;
  return {
    id: String(row["id"]),
    plan_id: typeof row["plan_id"] === "string" ? row["plan_id"] : null,
    status: String(row["status"]),
    price_cents: Number(row["price_cents"] ?? 0),
    currency: String(row["currency"] ?? "usd"),
    interval_unit: (row["interval_unit"] ?? "month") as UserSubscription["interval_unit"],
    interval_count: Number(row["interval_count"] ?? 1),
    current_period_start: typeof row["current_period_start"] === "string" ? row["current_period_start"] : null,
    current_period_end: typeof row["current_period_end"] === "string" ? row["current_period_end"] : null,
    cancel_at_period_end: Boolean(row["cancel_at_period_end"]),
    cancelled_at: typeof row["cancelled_at"] === "string" ? row["cancelled_at"] : null,
    stripe_subscription_id:
      typeof row["stripe_subscription_id"] === "string" ? row["stripe_subscription_id"] : null,
    stripe_customer_id: typeof row["stripe_customer_id"] === "string" ? row["stripe_customer_id"] : null,
    plan,
  };
}

export const listPublicPlans = createServerFn({ method: "GET" }).handler(async (): Promise<SubscriptionPlan[]> => {
  const { data, error } = await publicClient()
    .from("subscription_plans")
    .select("*")
    .eq("status", "active")
    .order("display_order", { ascending: true })
    .order("price_cents", { ascending: true })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapPlan(row as unknown as Record<string, unknown>));
});

export const getBusinessSnapshot = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BusinessSnapshot> => {
    const { supabase, userId } = context;
    const [subscriptionResult, demoResult, accountResult, rewardsResult, eventsResult, usageResult] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("*, plan:subscription_plans(*)")
        .in("status", ["active", "trialing", "past_due", "cancelled"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from("demo_usage").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("account_controls").select("status").eq("user_id", userId).maybeSingle(),
      supabase.from("ad_rewards").select("seconds_granted").eq("status", "granted").limit(500),
      supabase
        .from("billing_events")
        .select("id, event_type, status, amount_cents, currency, occurred_at")
        .order("occurred_at", { ascending: false })
        .limit(12),
      supabase.from("usage_events").select("quantity, created_at").eq("event_type", "session_second").limit(5000),
    ]);
    const subscription = mapSubscription(
      (subscriptionResult.data ?? null) as unknown as Record<string, unknown> | null,
    );
    const totalSeconds = demoResult.data?.total_seconds ?? 3600;
    const consumedSeconds = demoResult.data?.consumed_seconds ?? 0;
    const extensionSeconds = demoResult.data?.extension_seconds ?? 0;
    const periodStart = subscription?.current_period_start;
    const periodEnd = subscription?.current_period_end;
    const currentPeriodSeconds = (usageResult.data ?? [])
      .filter((event) => {
        if (!periodStart || !periodEnd) return false;
        return event.created_at >= periodStart && event.created_at < periodEnd;
      })
      .reduce((sum, event) => sum + Number(event.quantity), 0);
    return {
      plan: subscription,
      demo: {
        totalSeconds,
        consumedSeconds,
        extensionSeconds,
        remainingSeconds: Math.max(0, totalSeconds + extensionSeconds - consumedSeconds),
      },
      accountStatus: accountResult.data?.status === "suspended" ? "suspended" : "active",
      extensionsReceived: (rewardsResult.data ?? []).reduce((sum, reward) => sum + reward.seconds_granted, 0),
      billingEvents: eventsResult.data ?? [],
      currentPeriodSeconds,
    };
  });

const CreateSessionInput = z.object({
  title: z.string().max(240),
  targetRole: z.string().max(200).nullable(),
  companyName: z.string().max(200).nullable(),
  jobDescription: z.string().max(20000).nullable(),
  meetingPlatform: z.string().max(60),
  projectId: z.string().uuid().nullable(),
  resumeDocumentId: z.string().uuid().nullable(),
});

export const createBillableSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateSessionInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: account } = await supabase
      .from("account_controls")
      .select("status")
      .eq("user_id", userId)
      .maybeSingle();
    if (account?.status === "suspended") throw new Error("Your account is suspended. Contact support to reactivate it.");

    const [{ data: subscription }, { data: demo }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("id")
        .in("status", ["active", "trialing"])
        .gt("current_period_end", new Date().toISOString())
        .limit(1)
        .maybeSingle(),
      supabase.from("demo_usage").select("*").eq("user_id", userId).maybeSingle(),
    ]);
    const remaining = Math.max(
      0,
      (demo?.total_seconds ?? 3600) + (demo?.extension_seconds ?? 0) - (demo?.consumed_seconds ?? 0),
    );
    if (!subscription && remaining <= 0) {
      throw new Error("Your free hour has been used. View upgrade options or an eligible verified reward.");
    }

    const { data: session, error } = await supabase
      .from("interview_sessions")
      .insert({
        user_id: userId,
        title: data.title,
        target_role: data.targetRole,
        company_name: data.companyName,
        job_description: data.jobDescription,
        meeting_platform: data.meetingPlatform,
        project_id: data.projectId,
        resume_document_id: data.resumeDocumentId,
        status: "configuring",
        access_type: subscription ? "paid" : "demo",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return session;
  });

export const beginSessionUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<UsageResult> => {
    const { data: result, error } = await context.supabase.rpc("begin_session_usage", {
      p_session_id: data.sessionId,
    });
    if (error) throw new Error(error.message);
    return result as unknown as UsageResult;
  });

export const syncSessionUsage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ sessionId: z.string().uuid(), end: z.boolean().default(false) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<UsageResult> => {
    const { data: result, error } = await context.supabase.rpc("sync_session_usage", {
      p_session_id: data.sessionId,
      p_end: data.end,
    });
    if (error) throw new Error(error.message);
    return result as unknown as UsageResult;
  });

export const validateDiscount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ planId: z.string().uuid(), code: z.string().trim().min(2).max(60) }).parse(input),
  )
  .handler(async ({ data, context }): Promise<DiscountQuote> => {
    const code = data.code.toUpperCase();
    const { data: planRow, error: planError } = await context.supabase
      .from("subscription_plans")
      .select("*")
      .eq("id", data.planId)
      .eq("status", "active")
      .maybeSingle();
    if (planError || !planRow) throw new Error("This plan is no longer available.");
    const plan = mapPlan(planRow as unknown as Record<string, unknown>);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: discount }, { data: applicable }, { data: redemptions }] = await Promise.all([
      supabaseAdmin.from("discount_codes").select("*").eq("code", code).maybeSingle(),
      supabaseAdmin.from("discount_code_plans").select("plan_id").eq("plan_id", data.planId),
      supabaseAdmin.from("discount_redemptions").select("user_id, status").in("status", ["pending", "redeemed"]).limit(10000),
    ]);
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
    if ((applicable ?? []).length > 0 && !(applicable ?? []).some((row) => row.plan_id === data.planId)) {
      return invalid("This code does not apply to the selected plan.");
    }
    const allForCode = (redemptions ?? []).filter((row) => row.user_id === context.userId);
    const { count: totalRedemptions } = await supabaseAdmin
      .from("discount_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("discount_code_id", discount.id)
      .in("status", ["pending", "redeemed"]);
    if (discount.usage_limit != null && (totalRedemptions ?? 0) >= discount.usage_limit) {
      return invalid("This discount has reached its usage limit.");
    }
    if (allForCode.length >= discount.per_user_limit) return invalid("You have already used this discount.");
    if (plan.price_cents < discount.minimum_amount_cents) return invalid("This plan does not meet the minimum purchase amount.");
    if (discount.discount_type === "fixed" && discount.currency && discount.currency.toLowerCase() !== plan.currency.toLowerCase()) {
      return invalid("This discount uses a different currency.");
    }
    const rawDiscount = discount.discount_type === "percentage"
      ? Math.round(plan.price_cents * Number(discount.percentage ?? 0) / 100)
      : Number(discount.amount_cents ?? 0);
    const discountCents = Math.min(plan.price_cents, Math.max(0, rawDiscount));
    return {
      valid: true,
      code,
      originalCents: plan.price_cents,
      discountCents,
      finalCents: plan.price_cents - discountCents,
      currency: plan.currency,
      message: `${code} applied.`,
    };
  });

export const getRewardedAdAvailability = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("business_settings")
      .select("value")
      .eq("key", "rewarded_ads")
      .maybeSingle();
    const value = (data?.value ?? {}) as { enabled?: boolean; provider?: string; extension_seconds?: number };
    return {
      enabled: value.enabled === true && value.provider !== "not_configured",
      provider: value.provider ?? "not_configured",
      extensionSeconds: Math.max(0, Number(value.extension_seconds ?? 900)),
      message: value.enabled === true ? "Verified rewarded ads are available." : "A rewarded-ad provider has not been connected yet.",
    };
  });

export const recordAdIntent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      sessionId: z.string().uuid().nullable(),
      provider: z.string().min(1).max(60),
      eventType: z.enum(["impression", "start"]),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("record_ad_intent", {
      p_session_id: data.sessionId,
      p_provider: data.provider,
      p_event_type: data.eventType,
    });
    if (error) throw new Error(error.message);
    return { id };
  });

export async function readPlanById(supabase: SupabaseClient<Database>, id: string): Promise<SubscriptionPlan | null> {
  const { data } = await supabase.from("subscription_plans").select("*").eq("id", id).maybeSingle();
  return data ? mapPlan(data as unknown as Record<string, unknown>) : null;
}
