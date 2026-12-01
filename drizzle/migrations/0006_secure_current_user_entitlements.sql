CREATE OR REPLACE FUNCTION public.current_billable_subscription(p_user_id uuid, p_environment text)
RETURNS SETOF public.subscriptions LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid()) THEN
    RAISE EXCEPTION 'Subscription access denied' USING ERRCODE = '42501';
  END IF;
  IF p_environment NOT IN ('sandbox', 'live') THEN RAISE EXCEPTION 'Invalid payment environment'; END IF;
  RETURN QUERY SELECT s.* FROM public.subscriptions s WHERE s.user_id = p_user_id AND s.environment = p_environment
    AND ((s.status IN ('active','trialing') AND (s.current_period_end IS NULL OR s.current_period_end > now()))
      OR (s.status IN ('past_due','cancelled') AND s.current_period_end > now()))
    ORDER BY s.current_period_end DESC NULLS LAST LIMIT 1;
END; $$;
REVOKE ALL ON FUNCTION public.current_billable_subscription(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_billable_subscription(uuid,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_session_entitlement(p_session_id uuid, p_user_id uuid DEFAULT auth.uid())
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.interview_sessions%ROWTYPE; r jsonb; other_session record; caller_id uuid := auth.uid();
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' AND (caller_id IS NULL OR p_user_id IS DISTINCT FROM caller_id) THEN
    RAISE EXCEPTION 'Session access denied' USING ERRCODE = '42501';
  END IF;
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  SELECT * INTO s FROM public.interview_sessions WHERE id=p_session_id AND user_id=p_user_id FOR UPDATE;
  IF NOT FOUND OR s.status NOT IN ('active','listening') OR s.usage_started_at IS NULL THEN
    RETURN jsonb_build_object('allowed',false,'remainingSeconds',0,'reason','Start an entitled live session first');
  END IF;
  IF EXISTS(SELECT 1 FROM public.account_controls WHERE user_id=p_user_id AND status='suspended') THEN
    RETURN jsonb_build_object('allowed',false,'remainingSeconds',0,'reason','Your account is suspended');
  END IF;
  -- Usage RPCs require auth.uid(). Set only transaction-local claims after verifying the caller.
  IF auth.role() = 'service_role' THEN
    PERFORM set_config('request.jwt.claim.sub',p_user_id::text,true);
    PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',p_user_id,'role','service_role')::text,true);
  END IF;
  FOR other_session IN SELECT id FROM public.interview_sessions WHERE user_id=p_user_id AND id<>p_session_id
    AND status IN ('active','listening') AND usage_started_at IS NOT NULL ORDER BY id
  LOOP PERFORM public.sync_session_usage(other_session.id,false); END LOOP;
  r := public.sync_session_usage(p_session_id,false);
  RETURN r;
END; $$;
REVOKE ALL ON FUNCTION public.check_session_entitlement(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_session_entitlement(uuid,uuid) TO authenticated, service_role;

REVOKE ALL ON public.interview_sessions FROM anon, authenticated;
GRANT SELECT ON public.interview_sessions TO authenticated;
GRANT UPDATE(title, company_name, target_role, job_description, answer_style, answer_length, language, answer_language, rolling_summary) ON public.interview_sessions TO authenticated;
GRANT ALL ON public.interview_sessions TO service_role;
DROP POLICY IF EXISTS "own sessions" ON public.interview_sessions;
CREATE POLICY "Owners read sessions" ON public.interview_sessions FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE POLICY "Owners edit session presentation" ON public.interview_sessions FOR UPDATE TO authenticated USING (user_id=(select auth.uid())) WITH CHECK (user_id=(select auth.uid()));

REVOKE ALL ON public.demo_usage, public.user_credits, public.usage_events, public.subscriptions, public.billing_events, public.ad_rewards, public.ad_events, public.discount_redemptions, public.account_controls, public.stripe_customers, public.stripe_webhook_events FROM anon, authenticated;
GRANT SELECT ON public.demo_usage, public.user_credits, public.usage_events, public.subscriptions, public.billing_events, public.ad_rewards, public.ad_events, public.discount_redemptions, public.account_controls, public.stripe_customers, public.stripe_webhook_events TO authenticated;
GRANT ALL ON public.demo_usage, public.user_credits, public.usage_events, public.subscriptions, public.billing_events, public.ad_rewards, public.ad_events, public.discount_redemptions, public.account_controls, public.stripe_customers, public.stripe_webhook_events TO service_role;
