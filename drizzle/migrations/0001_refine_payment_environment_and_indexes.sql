
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS environment text NOT NULL DEFAULT 'sandbox';
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS product_id text;
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS price_id text;
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_environment_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_environment_check CHECK (environment IN ('sandbox', 'live'));
CREATE INDEX IF NOT EXISTS subscriptions_user_environment_idx ON public.subscriptions (user_id, environment, created_at DESC);
CREATE INDEX IF NOT EXISTS ad_events_session_id_idx ON public.ad_events (session_id);
CREATE INDEX IF NOT EXISTS ad_rewards_session_id_idx ON public.ad_rewards (session_id);
CREATE INDEX IF NOT EXISTS billing_events_subscription_id_idx ON public.billing_events (subscription_id);
CREATE INDEX IF NOT EXISTS discount_redemptions_subscription_id_idx ON public.discount_redemptions (subscription_id);
