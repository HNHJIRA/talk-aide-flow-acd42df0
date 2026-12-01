
DROP POLICY "Active plans are public and admins can read all" ON public.subscription_plans;
CREATE POLICY "Active plans are publicly readable"
ON public.subscription_plans FOR SELECT
TO anon, authenticated
USING (status = 'active');
CREATE POLICY "Admins can read all plans"
ON public.subscription_plans FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));
