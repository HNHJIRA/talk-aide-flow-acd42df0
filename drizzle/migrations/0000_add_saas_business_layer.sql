
ALTER TABLE public.interview_sessions
  ADD COLUMN IF NOT EXISTS access_type text NOT NULL DEFAULT 'demo',
  ADD COLUMN IF NOT EXISTS usage_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS usage_accounted_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS usage_last_synced_at timestamptz;

ALTER TABLE public.interview_sessions
  DROP CONSTRAINT IF EXISTS interview_sessions_access_type_check;
ALTER TABLE public.interview_sessions
  ADD CONSTRAINT interview_sessions_access_type_check CHECK (access_type IN ('demo', 'free', 'paid'));

CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  interval_unit text NOT NULL CHECK (interval_unit IN ('day', 'week', 'month', 'year')),
  interval_count integer NOT NULL DEFAULT 1 CHECK (interval_count > 0),
  price_cents bigint NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'usd' CHECK (char_length(currency) = 3),
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  usage_limit_seconds integer CHECK (usage_limit_seconds IS NULL OR usage_limit_seconds >= 0),
  session_limit integer CHECK (session_limit IS NULL OR session_limit >= 0),
  session_duration_limit_seconds integer CHECK (session_duration_limit_seconds IS NULL OR session_duration_limit_seconds > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'inactive', 'archived')),
  display_order integer NOT NULL DEFAULT 100,
  is_recommended boolean NOT NULL DEFAULT false,
  stripe_price_id text UNIQUE,
  stripe_product_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscription_plans TO anon, authenticated;
GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active plans are public and admins can read all"
ON public.subscription_plans FOR SELECT TO anon, authenticated
USING (status = 'active' OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid REFERENCES public.subscription_plans(id),
  stripe_subscription_id text UNIQUE,
  stripe_customer_id text,
  status text NOT NULL DEFAULT 'incomplete' CHECK (status IN ('incomplete', 'trialing', 'active', 'past_due', 'cancelled', 'unpaid', 'incomplete_expired', 'paused')),
  price_cents bigint NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'usd',
  interval_unit text NOT NULL DEFAULT 'month',
  interval_count integer NOT NULL DEFAULT 1,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own subscriptions and admins read all"
ON public.subscriptions FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX subscriptions_user_status_idx ON public.subscriptions (user_id, status, current_period_end DESC);
CREATE INDEX subscriptions_plan_status_idx ON public.subscriptions (plan_id, status);

CREATE TABLE public.stripe_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  stripe_customer_id text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.stripe_customers TO authenticated;
GRANT ALL ON public.stripe_customers TO service_role;
ALTER TABLE public.stripe_customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own customer reference and admins read all"
ON public.stripe_customers FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.stripe_webhook_events TO authenticated;
GRANT ALL ON public.stripe_webhook_events TO service_role;
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read webhook receipts"
ON public.stripe_webhook_events FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.billing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subscription_id uuid REFERENCES public.subscriptions(id),
  stripe_event_id text,
  event_type text NOT NULL,
  status text NOT NULL,
  amount_cents bigint NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'usd',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.billing_events TO authenticated;
GRANT ALL ON public.billing_events TO service_role;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own billing events and admins read all"
ON public.billing_events FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX billing_events_user_date_idx ON public.billing_events (user_id, occurred_at DESC);
CREATE UNIQUE INDEX billing_events_stripe_event_uidx ON public.billing_events (stripe_event_id) WHERE stripe_event_id IS NOT NULL;

CREATE TABLE public.discount_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  percentage numeric CHECK (percentage IS NULL OR (percentage > 0 AND percentage <= 100)),
  amount_cents bigint CHECK (amount_cents IS NULL OR amount_cents > 0),
  currency text,
  starts_at timestamptz,
  expires_at timestamptz,
  usage_limit integer CHECK (usage_limit IS NULL OR usage_limit >= 0),
  per_user_limit integer NOT NULL DEFAULT 1 CHECK (per_user_limit > 0),
  minimum_amount_cents bigint NOT NULL DEFAULT 0 CHECK (minimum_amount_cents >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((discount_type = 'percentage' AND percentage IS NOT NULL) OR (discount_type = 'fixed' AND amount_cents IS NOT NULL))
);
GRANT SELECT ON public.discount_codes TO authenticated;
GRANT ALL ON public.discount_codes TO service_role;
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read discount codes"
ON public.discount_codes FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.discount_code_plans (
  discount_code_id uuid NOT NULL REFERENCES public.discount_codes(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.subscription_plans(id) ON DELETE CASCADE,
  PRIMARY KEY (discount_code_id, plan_id)
);
GRANT SELECT ON public.discount_code_plans TO authenticated;
GRANT ALL ON public.discount_code_plans TO service_role;
ALTER TABLE public.discount_code_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read discount plan eligibility"
ON public.discount_code_plans FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX discount_code_plans_plan_idx ON public.discount_code_plans (plan_id);

CREATE TABLE public.discount_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discount_code_id uuid NOT NULL REFERENCES public.discount_codes(id),
  user_id uuid NOT NULL,
  subscription_id uuid REFERENCES public.subscriptions(id),
  checkout_session_id text UNIQUE,
  amount_cents bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'redeemed', 'failed', 'reversed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.discount_redemptions TO authenticated;
GRANT ALL ON public.discount_redemptions TO service_role;
ALTER TABLE public.discount_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own redemptions and admins read all"
ON public.discount_redemptions FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX discount_redemptions_code_user_idx ON public.discount_redemptions (discount_code_id, user_id, status);

CREATE TABLE public.demo_usage (
  user_id uuid PRIMARY KEY,
  total_seconds integer NOT NULL DEFAULT 3600 CHECK (total_seconds >= 0),
  consumed_seconds integer NOT NULL DEFAULT 0 CHECK (consumed_seconds >= 0),
  extension_seconds integer NOT NULL DEFAULT 0 CHECK (extension_seconds >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.demo_usage TO authenticated;
GRANT ALL ON public.demo_usage TO service_role;
ALTER TABLE public.demo_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own demo usage and admins read all"
ON public.demo_usage FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.ad_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id uuid REFERENCES public.interview_sessions(id),
  provider text NOT NULL,
  provider_event_id text,
  event_type text NOT NULL CHECK (event_type IN ('impression', 'start', 'completion', 'reward')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);
GRANT SELECT ON public.ad_events TO authenticated;
GRANT ALL ON public.ad_events TO service_role;
ALTER TABLE public.ad_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own ad events and admins read all"
ON public.ad_events FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX ad_events_user_date_idx ON public.ad_events (user_id, created_at DESC);

CREATE TABLE public.ad_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id uuid REFERENCES public.interview_sessions(id),
  ad_event_id uuid UNIQUE REFERENCES public.ad_events(id),
  seconds_granted integer NOT NULL CHECK (seconds_granted > 0),
  status text NOT NULL DEFAULT 'granted' CHECK (status IN ('granted', 'reversed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ad_rewards TO authenticated;
GRANT ALL ON public.ad_rewards TO service_role;
ALTER TABLE public.ad_rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own ad rewards and admins read all"
ON public.ad_rewards FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX ad_rewards_user_date_idx ON public.ad_rewards (user_id, created_at DESC);

CREATE TABLE public.account_controls (
  user_id uuid PRIMARY KEY,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  reason text,
  suspended_at timestamptz,
  last_active_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.account_controls TO authenticated;
GRANT ALL ON public.account_controls TO service_role;
ALTER TABLE public.account_controls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own account status and admins read all"
ON public.account_controls FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.business_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.business_settings TO authenticated;
GRANT ALL ON public.business_settings TO service_role;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read business settings"
ON public.business_settings FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')));

INSERT INTO public.demo_usage (user_id, consumed_seconds, extension_seconds)
SELECT user_id, used_seconds, GREATEST(0, available_seconds - 3600)
FROM public.user_credits
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.account_controls (user_id, last_active_at)
SELECT user_id, updated_at FROM public.profiles
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.subscription_plans
  (name, description, interval_unit, interval_count, price_cents, currency, features, usage_limit_seconds, session_limit, session_duration_limit_seconds, status, display_order, is_recommended)
VALUES
  ('Pro Monthly', 'Full copilot access with flexible monthly billing.', 'month', 1, 1900, 'usd', '["Unlimited live sessions", "Resume-grounded answers", "Translation and interpreter", "Private desktop overlay"]'::jsonb, NULL, NULL, 7200, 'active', 10, false),
  ('Pro Annual', 'A full year of copilot access with two months saved.', 'year', 1, 19000, 'usd', '["Everything in Pro Monthly", "Two months saved", "Priority access to new features"]'::jsonb, NULL, NULL, 7200, 'active', 20, true)
ON CONFLICT DO NOTHING;

INSERT INTO public.business_settings (key, value) VALUES
  ('rewarded_ads', '{"enabled":false,"provider":"not_configured","extension_seconds":900}'::jsonb),
  ('demo', '{"total_seconds":3600}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.protect_session_usage_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user = 'authenticated' AND (
    NEW.access_type IS DISTINCT FROM OLD.access_type OR
    NEW.usage_started_at IS DISTINCT FROM OLD.usage_started_at OR
    NEW.usage_accounted_seconds IS DISTINCT FROM OLD.usage_accounted_seconds OR
    NEW.usage_last_synced_at IS DISTINCT FROM OLD.usage_last_synced_at OR
    NEW.credits_used IS DISTINCT FROM OLD.credits_used
  ) THEN
    RAISE EXCEPTION 'Usage accounting fields are server-managed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_session_usage_fields ON public.interview_sessions;
CREATE TRIGGER protect_session_usage_fields
BEFORE UPDATE ON public.interview_sessions
FOR EACH ROW EXECUTE FUNCTION public.protect_session_usage_fields();

CREATE OR REPLACE FUNCTION public.begin_session_usage(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.interview_sessions%ROWTYPE;
  v_demo public.demo_usage%ROWTYPE;
  v_subscription public.subscriptions%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
  v_remaining integer;
  v_used integer;
  v_sessions integer;
  v_other record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_session FROM public.interview_sessions WHERE id = p_session_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.account_controls WHERE user_id = auth.uid() AND status = 'suspended') THEN
    RAISE EXCEPTION 'Your account is suspended. Contact support to reactivate it.';
  END IF;
  IF v_session.status = 'completed' THEN RAISE EXCEPTION 'This session has already ended'; END IF;

  FOR v_other IN SELECT id FROM public.interview_sessions
    WHERE user_id = auth.uid() AND id <> p_session_id AND status = 'active' AND usage_started_at IS NOT NULL
  LOOP
    PERFORM public.sync_session_usage(v_other.id, false);
  END LOOP;

  SELECT * INTO v_subscription FROM public.subscriptions
    WHERE user_id = auth.uid() AND status IN ('active', 'trialing')
      AND (current_period_end IS NULL OR current_period_end > now())
    ORDER BY current_period_end DESC NULLS LAST LIMIT 1;

  IF FOUND THEN
    SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_subscription.plan_id;
    v_used := COALESCE((SELECT SUM(quantity)::integer FROM public.usage_events
      WHERE user_id = auth.uid() AND event_type = 'session_second'
        AND created_at >= v_subscription.current_period_start
        AND created_at < v_subscription.current_period_end), 0);
    v_remaining := CASE WHEN v_plan.usage_limit_seconds IS NULL THEN 2147483647 ELSE GREATEST(0, v_plan.usage_limit_seconds - v_used) END;
    IF v_plan.session_duration_limit_seconds IS NOT NULL THEN
      v_remaining := LEAST(v_remaining, GREATEST(0, v_plan.session_duration_limit_seconds - v_session.usage_accounted_seconds));
    END IF;
    SELECT COUNT(*) INTO v_sessions FROM public.interview_sessions
      WHERE user_id = auth.uid() AND access_type = 'paid'
        AND created_at >= v_subscription.current_period_start AND created_at < v_subscription.current_period_end;
    IF v_plan.session_limit IS NOT NULL AND v_sessions >= v_plan.session_limit AND v_session.usage_started_at IS NULL THEN
      RAISE EXCEPTION 'Your plan session limit has been reached';
    END IF;
    UPDATE public.interview_sessions SET access_type = 'paid' WHERE id = p_session_id;
  ELSE
    INSERT INTO public.demo_usage (user_id) VALUES (auth.uid()) ON CONFLICT (user_id) DO NOTHING;
    SELECT * INTO v_demo FROM public.demo_usage WHERE user_id = auth.uid() FOR UPDATE;
    v_remaining := GREATEST(0, v_demo.total_seconds + v_demo.extension_seconds - v_demo.consumed_seconds);
    UPDATE public.interview_sessions SET access_type = 'demo' WHERE id = p_session_id;
  END IF;

  IF v_remaining <= 0 THEN RAISE EXCEPTION 'Your available time has been used. Upgrade or use an eligible verified reward.'; END IF;

  UPDATE public.interview_sessions
  SET status = 'active', started_at = COALESCE(started_at, now()),
      usage_started_at = COALESCE(usage_started_at, now()),
      usage_last_synced_at = COALESCE(usage_last_synced_at, now())
  WHERE id = p_session_id
  RETURNING * INTO v_session;

  UPDATE public.account_controls SET last_active_at = now() WHERE user_id = auth.uid();
  RETURN jsonb_build_object('allowed', true, 'accessType', v_session.access_type, 'remainingSeconds', v_remaining, 'accountedSeconds', v_session.usage_accounted_seconds);
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_session_usage(p_session_id uuid, p_end boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.interview_sessions%ROWTYPE;
  v_demo public.demo_usage%ROWTYPE;
  v_subscription public.subscriptions%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
  v_elapsed integer;
  v_remaining integer;
  v_consumed integer;
  v_used integer;
  v_exhausted boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_session FROM public.interview_sessions WHERE id = p_session_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
  IF v_session.usage_started_at IS NULL THEN
    IF p_end THEN UPDATE public.interview_sessions SET status = 'completed', ended_at = COALESCE(ended_at, now()) WHERE id = p_session_id; END IF;
    RETURN jsonb_build_object('allowed', false, 'remainingSeconds', 0, 'accountedSeconds', 0, 'exhausted', false);
  END IF;
  IF v_session.status = 'completed' THEN
    RETURN jsonb_build_object('allowed', false, 'remainingSeconds', 0, 'accountedSeconds', v_session.usage_accounted_seconds, 'exhausted', false);
  END IF;

  v_elapsed := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (now() - v_session.usage_last_synced_at)))::integer);
  IF v_session.access_type = 'paid' THEN
    SELECT * INTO v_subscription FROM public.subscriptions
      WHERE user_id = auth.uid() AND status IN ('active', 'trialing')
        AND (current_period_end IS NULL OR current_period_end > now())
      ORDER BY current_period_end DESC NULLS LAST LIMIT 1;
    IF NOT FOUND THEN
      v_remaining := 0;
    ELSE
      SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_subscription.plan_id;
      v_used := COALESCE((SELECT SUM(quantity)::integer FROM public.usage_events
        WHERE user_id = auth.uid() AND event_type = 'session_second'
          AND created_at >= v_subscription.current_period_start AND created_at < v_subscription.current_period_end), 0);
      v_remaining := CASE WHEN v_plan.usage_limit_seconds IS NULL THEN 2147483647 ELSE GREATEST(0, v_plan.usage_limit_seconds - v_used) END;
      IF v_plan.session_duration_limit_seconds IS NOT NULL THEN
        v_remaining := LEAST(v_remaining, GREATEST(0, v_plan.session_duration_limit_seconds - v_session.usage_accounted_seconds));
      END IF;
    END IF;
  ELSE
    SELECT * INTO v_demo FROM public.demo_usage WHERE user_id = auth.uid() FOR UPDATE;
    v_remaining := GREATEST(0, v_demo.total_seconds + v_demo.extension_seconds - v_demo.consumed_seconds);
  END IF;

  v_consumed := LEAST(v_elapsed, v_remaining);
  v_exhausted := v_remaining - v_consumed <= 0;

  IF v_consumed > 0 THEN
    IF v_session.access_type = 'demo' THEN
      UPDATE public.demo_usage SET consumed_seconds = consumed_seconds + v_consumed, updated_at = now() WHERE user_id = auth.uid();
      UPDATE public.user_credits SET used_seconds = used_seconds + v_consumed, updated_at = now() WHERE user_id = auth.uid();
    END IF;
    INSERT INTO public.usage_events (user_id, session_id, event_type, quantity, metadata)
    VALUES (auth.uid(), p_session_id, 'session_second', v_consumed, jsonb_build_object('accessType', v_session.access_type));
    UPDATE public.interview_sessions
    SET usage_accounted_seconds = usage_accounted_seconds + v_consumed,
        credits_used = credits_used + v_consumed,
        usage_last_synced_at = now()
    WHERE id = p_session_id;
  ELSE
    UPDATE public.interview_sessions SET usage_last_synced_at = now() WHERE id = p_session_id;
  END IF;

  IF p_end OR v_exhausted THEN
    UPDATE public.interview_sessions
    SET status = 'completed', ended_at = COALESCE(ended_at, now()),
        duration_seconds = GREATEST(duration_seconds, usage_accounted_seconds)
    WHERE id = p_session_id;
  END IF;

  RETURN jsonb_build_object(
    'allowed', NOT (p_end OR v_exhausted),
    'accessType', v_session.access_type,
    'remainingSeconds', GREATEST(0, v_remaining - v_consumed),
    'accountedSeconds', v_session.usage_accounted_seconds + v_consumed,
    'consumedNow', v_consumed,
    'exhausted', v_exhausted
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_ad_intent(p_session_id uuid, p_provider text, p_event_type text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_event_type NOT IN ('impression', 'start') THEN RAISE EXCEPTION 'Only ad impressions and starts can be recorded by a user'; END IF;
  IF p_session_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.interview_sessions WHERE id = p_session_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Session not found';
  END IF;
  INSERT INTO public.ad_events (user_id, session_id, provider, event_type)
  VALUES (auth.uid(), p_session_id, left(p_provider, 60), p_event_type) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_verified_ad_reward(
  p_user_id uuid,
  p_session_id uuid,
  p_provider text,
  p_provider_event_id text,
  p_extension_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_event_id uuid; v_existing jsonb;
BEGIN
  IF current_user <> 'service_role' THEN RAISE EXCEPTION 'Only a verified server reward event can grant time'; END IF;
  IF p_extension_seconds <= 0 OR p_extension_seconds > 86400 THEN RAISE EXCEPTION 'Invalid extension amount'; END IF;
  SELECT jsonb_build_object('eventId', id) INTO v_existing FROM public.ad_events WHERE provider = p_provider AND provider_event_id = p_provider_event_id;
  IF v_existing IS NOT NULL THEN RETURN v_existing || jsonb_build_object('idempotent', true); END IF;
  INSERT INTO public.ad_events (user_id, session_id, provider, provider_event_id, event_type)
  VALUES (p_user_id, p_session_id, p_provider, p_provider_event_id, 'completion') RETURNING id INTO v_event_id;
  INSERT INTO public.ad_rewards (user_id, session_id, ad_event_id, seconds_granted)
  VALUES (p_user_id, p_session_id, v_event_id, p_extension_seconds);
  INSERT INTO public.demo_usage (user_id, extension_seconds) VALUES (p_user_id, p_extension_seconds)
  ON CONFLICT (user_id) DO UPDATE SET extension_seconds = public.demo_usage.extension_seconds + p_extension_seconds, updated_at = now();
  UPDATE public.user_credits SET available_seconds = available_seconds + p_extension_seconds, updated_at = now() WHERE user_id = p_user_id;
  RETURN jsonb_build_object('eventId', v_event_id, 'secondsGranted', p_extension_seconds, 'idempotent', false);
END;
$$;

REVOKE ALL ON FUNCTION public.begin_session_usage(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.sync_session_usage(uuid, boolean) FROM public, anon;
REVOKE ALL ON FUNCTION public.record_ad_intent(uuid, text, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.grant_verified_ad_reward(uuid, uuid, text, text, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_session_usage(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sync_session_usage(uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.record_ad_intent(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.grant_verified_ad_reward(uuid, uuid, text, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'))
  ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.user_credits (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.demo_usage (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.account_controls (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_subscription_plans_updated_at BEFORE UPDATE ON public.subscription_plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_stripe_customers_updated_at BEFORE UPDATE ON public.stripe_customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_discount_codes_updated_at BEFORE UPDATE ON public.discount_codes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_account_controls_updated_at BEFORE UPDATE ON public.account_controls FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
