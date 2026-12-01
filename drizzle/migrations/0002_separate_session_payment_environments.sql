
ALTER TABLE public.interview_sessions ADD COLUMN IF NOT EXISTS payment_environment text NOT NULL DEFAULT 'sandbox';
ALTER TABLE public.interview_sessions DROP CONSTRAINT IF EXISTS interview_sessions_payment_environment_check;
ALTER TABLE public.interview_sessions ADD CONSTRAINT interview_sessions_payment_environment_check CHECK (payment_environment IN ('sandbox', 'live'));

CREATE OR REPLACE FUNCTION public.protect_session_usage_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user = 'authenticated' AND (
    NEW.access_type IS DISTINCT FROM OLD.access_type OR
    NEW.payment_environment IS DISTINCT FROM OLD.payment_environment OR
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
    WHERE user_id = auth.uid() AND environment = v_session.payment_environment AND status IN ('active', 'trialing')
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
      WHERE user_id = auth.uid() AND access_type = 'paid' AND payment_environment = v_session.payment_environment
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
      WHERE user_id = auth.uid() AND environment = v_session.payment_environment AND status IN ('active', 'trialing')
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
