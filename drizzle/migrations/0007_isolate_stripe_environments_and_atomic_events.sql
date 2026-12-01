ALTER TABLE public.stripe_customers ADD COLUMN environment text NOT NULL DEFAULT 'sandbox';
ALTER TABLE public.stripe_customers DROP CONSTRAINT IF EXISTS stripe_customers_user_id_key;
ALTER TABLE public.stripe_customers DROP CONSTRAINT IF EXISTS stripe_customers_stripe_customer_id_key;
CREATE UNIQUE INDEX stripe_customers_user_env_key ON public.stripe_customers(user_id,environment);
CREATE UNIQUE INDEX stripe_customers_customer_env_key ON public.stripe_customers(stripe_customer_id,environment);
ALTER TABLE public.subscriptions ADD COLUMN reconciled_at_ms bigint NOT NULL DEFAULT 0;
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_stripe_subscription_id_key;
CREATE UNIQUE INDEX subscriptions_stripe_env_key ON public.subscriptions(stripe_subscription_id,environment);
ALTER TABLE public.billing_events ADD COLUMN environment text NOT NULL DEFAULT 'sandbox';
ALTER TABLE public.billing_events ADD COLUMN stripe_invoice_id text;
ALTER TABLE public.billing_events ADD COLUMN reconciled_at_ms bigint NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX billing_invoice_environment_key ON public.billing_events(stripe_invoice_id,environment);
ALTER TABLE public.stripe_webhook_events ADD COLUMN environment text NOT NULL DEFAULT 'sandbox';
ALTER TABLE public.stripe_webhook_events DROP CONSTRAINT IF EXISTS stripe_webhook_events_pkey;
ALTER TABLE public.stripe_webhook_events ADD PRIMARY KEY(event_id,environment);

CREATE OR REPLACE FUNCTION public.apply_verified_payment_event(p_event_id text,p_event_type text,p_environment text,p_snapshot_ms bigint,p_subscription jsonb DEFAULT NULL,p_invoice jsonb DEFAULT NULL,p_discount jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_subscription_id uuid; v_customer text; v_user uuid; v_discount_id uuid; v_sub public.subscriptions%ROWTYPE; v_invoice public.billing_events%ROWTYPE;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Verified payment handler required' USING ERRCODE='42501'; END IF;
 IF p_environment NOT IN ('sandbox','live') THEN RAISE EXCEPTION 'Invalid environment'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_environment || ':' || p_event_id,0));
 IF EXISTS(SELECT 1 FROM public.stripe_webhook_events WHERE event_id=p_event_id AND environment=p_environment) THEN RETURN jsonb_build_object('duplicate',true); END IF;
 IF p_subscription IS NOT NULL THEN
  v_sub := jsonb_populate_record(NULL::public.subscriptions,p_subscription);
  IF v_sub.user_id IS NULL OR v_sub.stripe_subscription_id IS NULL THEN RAISE EXCEPTION 'Missing subscription identity'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_environment || ':' || v_sub.stripe_subscription_id,1));
  INSERT INTO public.subscriptions(user_id,plan_id,stripe_subscription_id,stripe_customer_id,product_id,price_id,status,price_cents,currency,interval_unit,interval_count,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,environment,reconciled_at_ms)
  VALUES(v_sub.user_id,v_sub.plan_id,v_sub.stripe_subscription_id,v_sub.stripe_customer_id,v_sub.product_id,v_sub.price_id,v_sub.status,v_sub.price_cents,v_sub.currency,v_sub.interval_unit,v_sub.interval_count,v_sub.current_period_start,v_sub.current_period_end,v_sub.cancel_at_period_end,v_sub.cancelled_at,p_environment,p_snapshot_ms)
  ON CONFLICT(stripe_subscription_id,environment) DO UPDATE SET plan_id=EXCLUDED.plan_id,stripe_customer_id=EXCLUDED.stripe_customer_id,product_id=EXCLUDED.product_id,price_id=EXCLUDED.price_id,status=EXCLUDED.status,price_cents=EXCLUDED.price_cents,currency=EXCLUDED.currency,interval_unit=EXCLUDED.interval_unit,interval_count=EXCLUDED.interval_count,current_period_start=EXCLUDED.current_period_start,current_period_end=EXCLUDED.current_period_end,cancel_at_period_end=EXCLUDED.cancel_at_period_end,cancelled_at=EXCLUDED.cancelled_at,reconciled_at_ms=EXCLUDED.reconciled_at_ms,updated_at=now()
  WHERE public.subscriptions.reconciled_at_ms <= EXCLUDED.reconciled_at_ms AND public.subscriptions.user_id=EXCLUDED.user_id;
  SELECT id INTO v_subscription_id FROM public.subscriptions WHERE stripe_subscription_id=v_sub.stripe_subscription_id AND environment=p_environment;
  IF v_sub.stripe_customer_id IS NOT NULL THEN
   INSERT INTO public.stripe_customers(user_id,stripe_customer_id,environment) VALUES(v_sub.user_id,v_sub.stripe_customer_id,p_environment)
   ON CONFLICT(user_id,environment) DO UPDATE SET stripe_customer_id=EXCLUDED.stripe_customer_id,updated_at=now();
  END IF;
 END IF;
 IF p_invoice IS NOT NULL THEN
  v_invoice := jsonb_populate_record(NULL::public.billing_events,p_invoice);
  IF v_invoice.user_id IS NULL OR v_invoice.stripe_invoice_id IS NULL THEN RAISE EXCEPTION 'Missing invoice identity'; END IF;
  INSERT INTO public.billing_events(user_id,subscription_id,stripe_event_id,event_type,status,amount_cents,currency,occurred_at,metadata,environment,stripe_invoice_id,reconciled_at_ms)
  VALUES(v_invoice.user_id,COALESCE(v_subscription_id,v_invoice.subscription_id),p_event_id,v_invoice.event_type,v_invoice.status,v_invoice.amount_cents,v_invoice.currency,v_invoice.occurred_at,v_invoice.metadata,p_environment,v_invoice.stripe_invoice_id,p_snapshot_ms)
  ON CONFLICT(stripe_invoice_id,environment) DO UPDATE SET subscription_id=COALESCE(EXCLUDED.subscription_id,public.billing_events.subscription_id),stripe_event_id=EXCLUDED.stripe_event_id,event_type=EXCLUDED.event_type,status=EXCLUDED.status,amount_cents=EXCLUDED.amount_cents,metadata=EXCLUDED.metadata,reconciled_at_ms=EXCLUDED.reconciled_at_ms
  WHERE public.billing_events.reconciled_at_ms <= EXCLUDED.reconciled_at_ms;
 END IF;
 IF p_discount IS NOT NULL THEN
  SELECT id INTO v_discount_id FROM public.discount_codes WHERE code=p_discount->>'code';
  IF v_discount_id IS NOT NULL THEN
   INSERT INTO public.discount_redemptions(discount_code_id,user_id,checkout_session_id,amount_cents,status)
   VALUES(v_discount_id,(p_discount->>'user_id')::uuid,p_discount->>'checkout_session_id',(p_discount->>'amount_cents')::bigint,'redeemed')
   ON CONFLICT(checkout_session_id) DO NOTHING;
  END IF;
 END IF;
 INSERT INTO public.stripe_webhook_events(event_id,event_type,environment,metadata) VALUES(p_event_id,p_event_type,p_environment,jsonb_build_object('environment',p_environment));
 RETURN jsonb_build_object('duplicate',false);
END; $$;
REVOKE ALL ON FUNCTION public.apply_verified_payment_event(text,text,text,bigint,jsonb,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_verified_payment_event(text,text,text,bigint,jsonb,jsonb,jsonb) TO service_role;
