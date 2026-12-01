import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || !data) throw new Error("Administrator access required.");
}

async function adminDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const now = new Date();
    const dayStart = new Date(now); dayStart.setUTCHours(0, 0, 0, 0);
    const weekStart = new Date(now.getTime() - 7 * 86400000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const activeStart = new Date(now.getTime() - 30 * 86400000);
    const [users, today, week, month, active, subscriptions, sessions, billing, ads, rewards, demo] = await Promise.all([
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", dayStart.toISOString()),
      db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", weekStart.toISOString()),
      db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", monthStart.toISOString()),
      db.from("account_controls").select("user_id", { count: "exact", head: true }).gte("last_active_at", activeStart.toISOString()),
      db.from("subscriptions").select("user_id, status, price_cents, interval_unit, interval_count").limit(5000),
      db.from("interview_sessions").select("id", { count: "exact", head: true }),
      db.from("billing_events").select("amount_cents, currency").eq("status", "paid").limit(10000),
      db.from("ad_events").select("id", { count: "exact", head: true }).eq("event_type", "impression"),
      db.from("ad_rewards").select("id", { count: "exact", head: true }).eq("status", "granted"),
      db.from("demo_usage").select("consumed_seconds").limit(10000),
    ]);
    const activeSubscriptions = (subscriptions.data ?? []).filter((row) => ["active", "trialing"].includes(row.status));
    const revenueByCurrency: Record<string, number> = {};
    for (const row of billing.data ?? []) {
      revenueByCurrency[row.currency] = (revenueByCurrency[row.currency] ?? 0) + row.amount_cents;
    }
    const mrrCents = activeSubscriptions.reduce((sum, row) => {
      const annual = row.interval_unit === "year" ? row.price_cents / 12 / row.interval_count
        : row.interval_unit === "week" ? row.price_cents * 52 / 12 / row.interval_count
          : row.interval_unit === "day" ? row.price_cents * 365 / 12 / row.interval_count
            : row.price_cents / row.interval_count;
      return sum + Math.round(annual);
    }, 0);
    return {
      totalUsers: users.count ?? 0,
      newToday: today.count ?? 0,
      newThisWeek: week.count ?? 0,
      newThisMonth: month.count ?? 0,
      activeUsers: active.count ?? 0,
      freeUsers: Math.max(0, (users.count ?? 0) - new Set(activeSubscriptions.map((row) => row.user_id)).size),
      paidUsers: new Set(activeSubscriptions.map((row) => row.user_id)).size,
      activeSubscriptions: activeSubscriptions.length,
      cancelledSubscriptions: (subscriptions.data ?? []).filter((row) => row.status === "cancelled").length,
      totalSessions: sessions.count ?? 0,
      revenueByCurrency,
      mrrCents,
      adImpressions: ads.count ?? 0,
      adRewards: rewards.count ?? 0,
      demoSeconds: (demo.data ?? []).reduce((sum, row) => sum + row.consumed_seconds, 0),
    };
  });

export const listAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const [{ data: authData }, { data: profiles }, { data: controls }, { data: subscriptions }, { data: sessions }, { data: billing }] = await Promise.all([
      db.auth.admin.listUsers({ page: 1, perPage: 500 }),
      db.from("profiles").select("user_id, full_name, created_at").limit(1000),
      db.from("account_controls").select("*").limit(1000),
      db.from("subscriptions").select("user_id, status, environment, plan:subscription_plans(name)").limit(5000),
      db.from("interview_sessions").select("user_id, duration_seconds").limit(10000),
      db.from("billing_events").select("user_id, amount_cents, currency").eq("status", "paid").limit(10000),
    ]);
    return authData.users.map((user) => {
      const profile = (profiles ?? []).find((row) => row.user_id === user.id);
      const control = (controls ?? []).find((row) => row.user_id === user.id);
      const userSubscriptions = (subscriptions ?? []).filter((row) => row.user_id === user.id);
      const current = userSubscriptions.find((row) => ["active", "trialing", "past_due"].includes(row.status));
      const revenueByCurrency: Record<string, number> = {};
      for (const row of (billing ?? []).filter((event) => event.user_id === user.id)) {
        revenueByCurrency[row.currency] = (revenueByCurrency[row.currency] ?? 0) + row.amount_cents;
      }
      const userSessions = (sessions ?? []).filter((row) => row.user_id === user.id);
      return {
        id: user.id,
        email: user.email ?? "—",
        name: profile?.full_name ?? null,
        registeredAt: user.created_at,
        lastActiveAt: control?.last_active_at ?? user.last_sign_in_at ?? null,
        accountStatus: control?.status ?? "active",
        plan: (current?.plan as unknown as { name?: string } | null)?.name ?? "Free Plan",
        subscriptionStatus: current?.status ?? "free",
        environment: current?.environment ?? null,
        sessions: userSessions.length,
        usageSeconds: userSessions.reduce((sum, row) => sum + row.duration_seconds, 0),
        revenueByCurrency,
      };
    });
  });

export const setAccountStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), status: z.enum(["active", "suspended"]), reason: z.string().max(500).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const { error } = await db.from("account_controls").upsert({
      user_id: data.userId,
      status: data.status,
      reason: data.status === "suspended" ? data.reason ?? "Suspended by administrator" : null,
      suspended_at: data.status === "suspended" ? new Date().toISOString() : null,
    });
    if (error) throw new Error(error.message);
    return { saved: true };
  });

export const listAdminSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const [{ data: sessions }, { data: authData }] = await Promise.all([
      db.from("interview_sessions").select("id, user_id, title, meeting_platform, status, access_type, payment_environment, duration_seconds, credits_used, created_at, started_at, ended_at").order("created_at", { ascending: false }).limit(500),
      db.auth.admin.listUsers({ page: 1, perPage: 500 }),
    ]);
    const emails = new Map(authData.users.map((user) => [user.id, user.email ?? "—"]));
    return (sessions ?? []).map((session) => ({ ...session, email: emails.get(session.user_id) ?? "—" }));
  });

export const listAdminSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const { data, error } = await db.from("subscriptions").select("*, plan:subscription_plans(name)").order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listAdminPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const [{ data: plans }, { data: subscriptions }] = await Promise.all([
      db.from("subscription_plans").select("*").order("display_order").limit(100),
      db.from("subscriptions").select("plan_id, status, price_cents, interval_unit").limit(5000),
    ]);
    return (plans ?? []).map((plan) => ({
      ...plan,
      activeSubscribers: (subscriptions ?? []).filter((row) => row.plan_id === plan.id && ["active", "trialing"].includes(row.status)).length,
    }));
  });

const PlanInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(120),
  description: z.string().max(1000).nullable(),
  intervalUnit: z.enum(["day", "week", "month", "year"]),
  intervalCount: z.number().int().min(1).max(52),
  priceCents: z.number().int().min(0).max(100000000),
  currency: z.string().regex(/^[a-z]{3}$/),
  features: z.array(z.string().max(300)).max(30),
  usageLimitSeconds: z.number().int().min(0).nullable(),
  sessionLimit: z.number().int().min(0).nullable(),
  sessionDurationLimitSeconds: z.number().int().min(1).nullable(),
  status: z.enum(["draft", "active", "inactive", "archived"]),
  displayOrder: z.number().int().min(0).max(10000),
  isRecommended: z.boolean(),
  stripePriceId: z.string().regex(/^[a-z0-9_-]+$/).nullable(),
  stripeProductId: z.string().regex(/^[a-z0-9_-]+$/).nullable(),
  environment: z.enum(["sandbox", "live"]),
});

export type AdminPlanInput = z.infer<typeof PlanInput>;

export const saveAdminPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PlanInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    try {
      if (data.id && data.stripePriceId) {
        const { data: previous } = await db.from("subscription_plans").select("price_cents, currency, interval_unit, interval_count").eq("id", data.id).maybeSingle();
        const pricingChanged = previous && (previous.price_cents !== data.priceCents || previous.currency !== data.currency || previous.interval_unit !== data.intervalUnit || previous.interval_count !== data.intervalCount);
        if (pricingChanged) {
          const stripe = createStripeClient(data.environment);
          const prices = await stripe.prices.list({ lookup_keys: [data.stripePriceId] });
          const oldPrice = prices.data[0];
          if (!oldPrice) throw new Error("The existing payment price was not found.");
          const product = typeof oldPrice.product === "string" ? oldPrice.product : oldPrice.product.id;
          await stripe.prices.create({
            product,
            unit_amount: data.priceCents,
            currency: data.currency,
            recurring: { interval: data.intervalUnit, interval_count: data.intervalCount },
            lookup_key: data.stripePriceId,
            nickname: data.name,
            metadata: { lovable_external_id: data.stripePriceId },
          } as Stripe.PriceCreateParams);
        }
      }
      const { data: plan, error } = await db.from("subscription_plans").upsert({
        ...(data.id ? { id: data.id } : {}),
        name: data.name,
        description: data.description,
        interval_unit: data.intervalUnit,
        interval_count: data.intervalCount,
        price_cents: data.priceCents,
        currency: data.currency,
        features: data.features,
        usage_limit_seconds: data.usageLimitSeconds,
        session_limit: data.sessionLimit,
        session_duration_limit_seconds: data.sessionDurationLimitSeconds,
        status: data.status,
        display_order: data.displayOrder,
        is_recommended: data.isRecommended,
        stripe_price_id: data.stripePriceId,
        stripe_product_id: data.stripeProductId,
      }).select("*").single();
      if (error) throw error;
      return { plan };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });

export const listAdminDiscounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const [{ data: discounts }, { data: plans }, { data: redemptions }] = await Promise.all([
      db.from("discount_codes").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("discount_code_plans").select("*").limit(5000),
      db.from("discount_redemptions").select("discount_code_id, status").limit(10000),
    ]);
    return (discounts ?? []).map((discount) => ({
      ...discount,
      planIds: (plans ?? []).filter((row) => row.discount_code_id === discount.id).map((row) => row.plan_id),
      redemptionCount: (redemptions ?? []).filter((row) => row.discount_code_id === discount.id && row.status === "redeemed").length,
    }));
  });

const DiscountInput = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(2).max(60).regex(/^[A-Za-z0-9_-]+$/),
  active: z.boolean(),
  discountType: z.enum(["percentage", "fixed"]),
  percentage: z.number().min(0.01).max(100).nullable(),
  amountCents: z.number().int().min(1).nullable(),
  currency: z.string().regex(/^[a-z]{3}$/).nullable(),
  startsAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime().nullable(),
  usageLimit: z.number().int().min(0).nullable(),
  perUserLimit: z.number().int().min(1).max(100),
  minimumAmountCents: z.number().int().min(0),
  planIds: z.array(z.string().uuid()).max(100),
});

export type AdminDiscountInput = z.infer<typeof DiscountInput>;

export const saveAdminDiscount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DiscountInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const { data: discount, error } = await db.from("discount_codes").upsert({
      ...(data.id ? { id: data.id } : {}),
      code: data.code.toUpperCase(),
      active: data.active,
      discount_type: data.discountType,
      percentage: data.discountType === "percentage" ? data.percentage : null,
      amount_cents: data.discountType === "fixed" ? data.amountCents : null,
      currency: data.currency,
      starts_at: data.startsAt,
      expires_at: data.expiresAt,
      usage_limit: data.usageLimit,
      per_user_limit: data.perUserLimit,
      minimum_amount_cents: data.minimumAmountCents,
    }).select("id").single();
    if (error) throw new Error(error.message);
    const { error: deleteError } = await db.from("discount_code_plans").delete().eq("discount_code_id", discount.id);
    if (deleteError) throw new Error(deleteError.message);
    if (data.planIds.length) {
      const { error: plansError } = await db.from("discount_code_plans").insert(data.planIds.map((planId) => ({ discount_code_id: discount.id, plan_id: planId })));
      if (plansError) throw new Error(plansError.message);
    }
    return { saved: true };
  });

export const deleteAdminDiscount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const { count } = await db.from("discount_redemptions").select("id", { count: "exact", head: true }).eq("discount_code_id", data.id);
    if ((count ?? 0) > 0) throw new Error("This code has redemption history. Deactivate it instead of deleting it.");
    const { error } = await db.from("discount_codes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { deleted: true };
  });

export const listAdminAds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const [{ data: events }, { data: rewards }] = await Promise.all([
      db.from("ad_events").select("id, user_id, session_id, provider, event_type, created_at").order("created_at", { ascending: false }).limit(500),
      db.from("ad_rewards").select("*").order("created_at", { ascending: false }).limit(500),
    ]);
    return { events: events ?? [], rewards: rewards ?? [] };
  });

export const getAdminAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const since = new Date(Date.now() - 29 * 86400000); since.setUTCHours(0, 0, 0, 0);
    const [{ data: profiles }, { data: sessions }, { data: billing }, { data: events }, { data: rewards }, { data: subscriptions }] = await Promise.all([
      db.from("profiles").select("created_at").gte("created_at", since.toISOString()).limit(10000),
      db.from("interview_sessions").select("created_at, duration_seconds, access_type").gte("created_at", since.toISOString()).limit(10000),
      db.from("billing_events").select("occurred_at, amount_cents, currency, status").gte("occurred_at", since.toISOString()).limit(10000),
      db.from("ad_events").select("created_at, event_type").gte("created_at", since.toISOString()).limit(10000),
      db.from("ad_rewards").select("created_at, seconds_granted").gte("created_at", since.toISOString()).limit(10000),
      db.from("subscriptions").select("status, price_cents, interval_unit, interval_count, created_at").limit(5000),
    ]);
    const days = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(since.getTime() + index * 86400000);
      const key = isoDay(date);
      return {
        date: key,
        registrations: (profiles ?? []).filter((row) => row.created_at.startsWith(key)).length,
        sessions: (sessions ?? []).filter((row) => row.created_at.startsWith(key)).length,
        demoSeconds: (sessions ?? []).filter((row) => row.access_type === "demo" && row.created_at.startsWith(key)).reduce((sum, row) => sum + row.duration_seconds, 0),
        revenueCents: (billing ?? []).filter((row) => row.status === "paid" && row.occurred_at.startsWith(key)).reduce((sum, row) => sum + row.amount_cents, 0),
        adImpressions: (events ?? []).filter((row) => row.event_type === "impression" && row.created_at.startsWith(key)).length,
        adRewards: (rewards ?? []).filter((row) => row.created_at.startsWith(key)).length,
      };
    });
    const active = (subscriptions ?? []).filter((row) => ["active", "trialing"].includes(row.status));
    return {
      days,
      activeSubscriptions: active.length,
      cancelledSubscriptions: (subscriptions ?? []).filter((row) => row.status === "cancelled").length,
      mrrCents: active.reduce((sum, row) => sum + Math.round(row.interval_unit === "year" ? row.price_cents / 12 : row.price_cents), 0),
      annualRevenueCents: (billing ?? []).filter((row) => row.status === "paid").reduce((sum, row) => sum + row.amount_cents, 0),
      rewardedSeconds: (rewards ?? []).reduce((sum, row) => sum + row.seconds_granted, 0),
    };
  });

export const getAdminSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const db = await adminDb();
    const { data } = await db.from("business_settings").select("key, value, updated_at");
    return data ?? [];
  });

export const saveRewardedAdSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean(), provider: z.string().min(1).max(60), extensionSeconds: z.number().int().min(60).max(86400) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.enabled && !process.env["AD_REWARD_WEBHOOK_SECRET"]) {
      throw new Error("Connect and verify an ad provider before enabling rewards. No fake provider can be enabled.");
    }
    const db = await adminDb();
    const { error } = await db.from("business_settings").upsert({
      key: "rewarded_ads",
      value: { enabled: data.enabled, provider: data.provider, extension_seconds: data.extensionSeconds },
    });
    if (error) throw new Error(error.message);
    return { saved: true };
  });
