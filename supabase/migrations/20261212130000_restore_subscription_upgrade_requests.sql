-- Restore the upgrade-request workflow consumed by the seller/repair/technician dashboard.
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id text PRIMARY KEY,
  name_ar text NOT NULL,
  name_fr text NOT NULL,
  monthly_price_mad integer NOT NULL CHECK (monthly_price_mad >= 0),
  features_ar text[] NOT NULL DEFAULT '{}',
  features_fr text[] NOT NULL DEFAULT '{}',
  eligible_user_types text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.subscription_plans (id,name_ar,name_fr,monthly_price_mad,eligible_user_types,sort_order)
VALUES
 ('free','مجاني','Gratuit',0,ARRAY['seller','repair_shop','technician','advertiser','visitor'],0),
 ('starter','البداية','Starter',79,ARRAY['seller','repair_shop','technician'],1),
 ('pro','الاحترافية','Pro',149,ARRAY['seller','repair_shop','technician'],2),
 ('business','الأعمال','Business',299,ARRAY['seller','repair_shop','technician'],3)
ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.subscription_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 plan_id text NOT NULL REFERENCES public.subscription_plans(id),
 user_type text NOT NULL CHECK (user_type IN ('seller','repair_shop','technician')),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
 requested_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 reviewed_by uuid REFERENCES auth.users(id),
 admin_note text,
 payment_confirmed boolean NOT NULL DEFAULT false,
 payment_reference text
);
ALTER TABLE public.subscription_requests ADD COLUMN IF NOT EXISTS payment_confirmed boolean NOT NULL DEFAULT false;
ALTER TABLE public.subscription_requests ADD COLUMN IF NOT EXISTS payment_reference text;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subscription_plans_public_active_read ON public.subscription_plans;
CREATE POLICY subscription_plans_public_active_read ON public.subscription_plans FOR SELECT TO anon,authenticated USING (is_active);
DROP POLICY IF EXISTS subscription_requests_admin_all ON public.subscription_requests;
DROP POLICY IF EXISTS subscription_requests_owner_read ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_read ON public.subscription_requests FOR SELECT TO authenticated
 USING ((select auth.uid()) = user_id OR (select public.is_admin()));
DROP POLICY IF EXISTS subscription_requests_owner_insert ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_insert ON public.subscription_requests FOR INSERT TO authenticated
 WITH CHECK ((select auth.uid()) = user_id AND status='pending' AND reviewed_at IS NULL AND reviewed_by IS NULL
 AND admin_note IS NULL AND payment_confirmed=false
 AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=(select auth.uid()) AND p.user_type=subscription_requests.user_type)
 AND EXISTS (SELECT 1 FROM public.subscription_plans sp WHERE sp.id=subscription_requests.plan_id AND sp.is_active AND sp.id <> 'free' AND subscription_requests.user_type=ANY(sp.eligible_user_types)));
CREATE POLICY subscription_requests_admin_all ON public.subscription_requests FOR ALL TO authenticated
 USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));
GRANT SELECT ON public.subscription_plans TO anon,authenticated;
GRANT SELECT,INSERT ON public.subscription_requests TO authenticated;
REVOKE ALL ON public.subscription_requests FROM anon;
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_requests_one_pending_per_owner ON public.subscription_requests(user_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS idx_subscription_requests_owner_date ON public.subscription_requests(user_id,requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscription_requests_status_date ON public.subscription_requests(status,requested_at DESC);
CREATE INDEX IF NOT EXISTS subscription_requests_plan_id_idx ON public.subscription_requests(plan_id);
CREATE INDEX IF NOT EXISTS subscription_requests_reviewed_by_idx ON public.subscription_requests(reviewed_by);
NOTIFY pgrst, 'reload schema';