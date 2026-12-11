-- Prevent users from self-creating or modifying paid subscription records.
-- Subscription creation/activation is performed only by the transactional admin RPC.
BEGIN;

DROP POLICY IF EXISTS "owner_insert_subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "owner_update_subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS owner_insert_subscriptions ON public.subscriptions;
DROP POLICY IF EXISTS owner_update_subscriptions ON public.subscriptions;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.subscriptions FROM anon, authenticated;

DROP POLICY IF EXISTS subscriptions_admin_read ON public.subscriptions;
CREATE POLICY subscriptions_admin_read
  ON public.subscriptions FOR SELECT TO authenticated
  USING (public.is_admin());

GRANT SELECT ON TABLE public.subscriptions TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
