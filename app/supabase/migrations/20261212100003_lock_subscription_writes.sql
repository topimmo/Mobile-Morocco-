-- Lock subscription writes down to the intended owner/admin RPC path.
-- Preserve authenticated SELECT under the existing subscriptions_auth_select policy.
BEGIN;

DROP POLICY IF EXISTS "owner_insert_subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "owner_update_subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS owner_insert_subscriptions ON public.subscriptions;
DROP POLICY IF EXISTS owner_update_subscriptions ON public.subscriptions;
DROP POLICY IF EXISTS subscriptions_auth_insert ON public.subscriptions;
DROP POLICY IF EXISTS subscriptions_auth_update ON public.subscriptions;
DROP POLICY IF EXISTS subscriptions_auth_delete ON public.subscriptions;

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_type_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_plan_type_check
  CHECK (plan_type IN ('free', 'standard', 'professional', 'starter', 'pro', 'business'));

-- RLS does not protect TRUNCATE. Revoke every direct table privilege from
-- PUBLIC/anon/authenticated, then grant only row-filtered SELECT to signed-in users.
REVOKE ALL PRIVILEGES ON TABLE public.subscriptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.subscriptions TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
