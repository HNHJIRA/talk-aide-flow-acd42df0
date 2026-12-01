
DROP FUNCTION public.current_billable_subscription(uuid, text);
CREATE FUNCTION public.current_billable_subscription(p_user_id uuid, p_environment text)
RETURNS SETOF public.subscriptions
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.subscriptions
  WHERE user_id = p_user_id AND environment = p_environment
    AND (
      (status IN ('active', 'trialing', 'past_due') AND (current_period_end IS NULL OR current_period_end > now()))
      OR (status = 'cancelled' AND current_period_end > now())
    )
  ORDER BY current_period_end DESC NULLS LAST LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.current_billable_subscription(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.current_billable_subscription(uuid, text) TO authenticated, service_role;
