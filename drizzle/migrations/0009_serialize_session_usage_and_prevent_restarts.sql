DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.sync_session_usage(uuid,boolean)'::regprocedure) INTO definition;
 definition := replace(definition, 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Authentication required''; END IF;', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Authentication required''; END IF; PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));');
 EXECUTE definition;
 SELECT pg_get_functiondef('public.begin_session_usage(uuid)'::regprocedure) INTO definition;
 definition := replace(definition, 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Authentication required''; END IF;', 'IF auth.uid() IS NULL THEN RAISE EXCEPTION ''Authentication required''; END IF; PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));');
 definition := replace(definition, 'IF v_session.status = ''completed'' THEN RAISE EXCEPTION ''This session has already ended''; END IF;', 'IF v_session.status = ''completed'' THEN RAISE EXCEPTION ''This session has already ended''; END IF; IF v_session.usage_started_at IS NOT NULL THEN RETURN public.sync_session_usage(p_session_id,false); END IF;');
 definition := replace(definition, 'AND created_at >= v_subscription.current_period_start AND created_at < v_subscription.current_period_end;' || chr(10) || '    IF v_plan.session_limit', 'AND id <> p_session_id AND created_at >= v_subscription.current_period_start AND created_at < v_subscription.current_period_end;' || chr(10) || '    IF v_plan.session_limit');
 EXECUTE definition;
END $$;
