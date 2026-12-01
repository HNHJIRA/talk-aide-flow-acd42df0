-- Synthetic database regression fixtures, NOT proof of a Stripe payment.
-- All writes roll back inside the subtransaction; success is the final assertion.
DO $test$
DECLARE r jsonb; s jsonb; saved_status text; succeeded boolean := false; denied boolean := false;
BEGIN
 BEGIN
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  s := jsonb_build_object('user_id','11111111-1111-4111-8111-111111111111','plan_id','ab299b1f-b5fc-4da0-b035-89a0da9c8984','stripe_subscription_id','qa_atomic_subscription','stripe_customer_id','qa_atomic_customer','status','active','price_cents',200,'currency','usd','interval_unit','month','interval_count',1,'current_period_start',now(),'current_period_end',now()+interval '1 day','cancel_at_period_end',false);
  r:=public.apply_verified_payment_event('qa_atomic_1','customer.subscription.updated','sandbox',2000,s,NULL,NULL);
  IF r->>'duplicate'<>'false' THEN RAISE EXCEPTION 'First delivery failed'; END IF;
  r:=public.apply_verified_payment_event('qa_atomic_1','customer.subscription.updated','sandbox',2000,s,NULL,NULL);
  IF r->>'duplicate'<>'true' THEN RAISE EXCEPTION 'Replay failed'; END IF;
  r:=public.apply_verified_payment_event('qa_atomic_older','customer.subscription.updated','sandbox',1000,s || '{"status":"past_due"}'::jsonb,NULL,NULL);
  SELECT status INTO saved_status FROM public.subscriptions WHERE stripe_subscription_id='qa_atomic_subscription' AND environment='sandbox';
  IF saved_status<>'active' THEN RAISE EXCEPTION 'Older update regressed state'; END IF;
  r:=public.apply_verified_payment_event('qa_atomic_1','customer.subscription.updated','live',2000,s || '{"status":"cancelled"}'::jsonb,NULL,NULL);
  IF (SELECT count(*) FROM public.subscriptions WHERE stripe_subscription_id='qa_atomic_subscription')<>2 THEN RAISE EXCEPTION 'Environment isolation failed'; END IF;
  BEGIN
   PERFORM public.apply_verified_payment_event('qa_atomic_invalid','invoice.paid','sandbox',3000,NULL,'{"stripe_invoice_id":"invalid"}'::jsonb,NULL);
  EXCEPTION WHEN OTHERS THEN
   denied:=true;
  END;
  IF NOT denied THEN RAISE EXCEPTION 'Expected invalid invoice denial'; END IF;
  IF EXISTS(SELECT 1 FROM public.stripe_webhook_events WHERE event_id='qa_atomic_invalid') THEN RAISE EXCEPTION 'Failure committed receipt'; END IF;
  succeeded:=true;
  RAISE EXCEPTION USING ERRCODE='P0002', MESSAGE='Roll back regression fixtures';
 EXCEPTION WHEN SQLSTATE 'P0002' THEN NULL;
 END;
 IF NOT succeeded THEN RAISE EXCEPTION 'Regression tests did not complete'; END IF;
END $test$;
