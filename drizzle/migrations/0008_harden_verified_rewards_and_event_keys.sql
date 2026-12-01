DROP INDEX IF EXISTS public.billing_events_stripe_event_uidx;
CREATE UNIQUE INDEX billing_events_stripe_event_environment_uidx ON public.billing_events(stripe_event_id,environment) WHERE stripe_event_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.grant_verified_ad_reward(p_user_id uuid,p_session_id uuid,p_provider text,p_provider_event_id text,p_extension_seconds integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_event_id uuid; v_existing jsonb; config jsonb;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Only a verified server reward event can grant time' USING ERRCODE='42501'; END IF;
 SELECT value INTO config FROM public.business_settings WHERE key='rewarded_ads';
 IF COALESCE((config->>'enabled')::boolean,false) IS NOT TRUE OR config->>'provider' IS DISTINCT FROM p_provider OR p_provider='not_configured' THEN RAISE EXCEPTION 'Verified reward provider is not enabled'; END IF;
 IF p_extension_seconds <= 0 OR p_extension_seconds > 86400 OR p_extension_seconds IS DISTINCT FROM (config->>'extension_seconds')::integer THEN RAISE EXCEPTION 'Invalid extension amount'; END IF;
 IF p_session_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.interview_sessions WHERE id=p_session_id AND user_id=p_user_id) THEN RAISE EXCEPTION 'Session ownership required'; END IF;
 IF p_provider_event_id IS NULL OR length(p_provider_event_id)<8 THEN RAISE EXCEPTION 'Provider event required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_provider || ':' || p_provider_event_id,2));
 SELECT jsonb_build_object('eventId',id) INTO v_existing FROM public.ad_events WHERE provider=p_provider AND provider_event_id=p_provider_event_id;
 IF v_existing IS NOT NULL THEN RETURN v_existing || jsonb_build_object('idempotent',true); END IF;
 INSERT INTO public.ad_events(user_id,session_id,provider,provider_event_id,event_type) VALUES(p_user_id,p_session_id,p_provider,p_provider_event_id,'completion') RETURNING id INTO v_event_id;
 INSERT INTO public.ad_rewards(user_id,session_id,ad_event_id,seconds_granted) VALUES(p_user_id,p_session_id,v_event_id,p_extension_seconds);
 INSERT INTO public.demo_usage(user_id,extension_seconds) VALUES(p_user_id,p_extension_seconds) ON CONFLICT(user_id) DO UPDATE SET extension_seconds=public.demo_usage.extension_seconds+p_extension_seconds,updated_at=now();
 UPDATE public.user_credits SET available_seconds=available_seconds+p_extension_seconds,updated_at=now() WHERE user_id=p_user_id;
 RETURN jsonb_build_object('eventId',v_event_id,'secondsGranted',p_extension_seconds,'idempotent',false);
END; $$;
REVOKE ALL ON FUNCTION public.grant_verified_ad_reward(uuid,uuid,text,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grant_verified_ad_reward(uuid,uuid,text,text,integer) TO service_role;
