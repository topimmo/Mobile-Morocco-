-- Prevent users from self-creating or modifying paid subscription records.
-- Subscription creation/activation is performed only by the transactional admin RPC.
BEGIN;

DROP POLICY IF EXISTS "owner_insert_subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "owner_update_subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS owner_insert_subscriptions ON public.subscriptions;
DROP POLICY IF EXISTS owner_update_subscriptions ON public.subscriptions;

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_type_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_plan_type_check
  CHECK (plan_type IN ('free', 'standard', 'professional', 'starter', 'pro', 'business'));

REVOKE INSERT, UPDATE, DELETE ON TABLE public.subscriptions FROM anon, authenticated;

DROP POLICY IF EXISTS subscriptions_admin_read ON public.subscriptions;
CREATE POLICY subscriptions_admin_read
  ON public.subscriptions FOR SELECT TO authenticated
  USING (public.is_admin());

GRANT SELECT ON TABLE public.subscriptions TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
