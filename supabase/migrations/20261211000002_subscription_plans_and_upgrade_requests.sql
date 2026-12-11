-- Subscription catalogue and safe upgrade requests.
-- This migration does not charge customers or activate paid subscriptions.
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

INSERT INTO public.subscription_plans
  (id, name_ar, name_fr, monthly_price_mad, features_ar, features_fr, eligible_user_types, sort_order)
VALUES
  ('free', 'مجاني', 'Gratuit', 0,
   ARRAY['صفحة نشاط أساسية','عدد محدود من المنتجات','استقبال رسائل الزبائن'],
   ARRAY['Page professionnelle de base','Nombre limité de produits','Réception des messages'],
   ARRAY['seller','repair_shop','technician','advertiser','visitor'], 0),
  ('starter', 'البداية', 'Starter', 79,
   ARRAY['منتجات أكثر','إدارة المخزون الأساسية','إحصائيات الزيارات','صفحة متجر محسنة'],
   ARRAY['Plus de produits','Gestion de stock de base','Statistiques de visites','Page boutique améliorée'],
   ARRAY['seller','repair_shop','technician'], 1),
  ('pro', 'الاحترافية', 'Pro', 149,
   ARRAY['إدارة متقدمة للمخزون والطلبات','إحصائيات التفاعل','أدوات قطع الغيار والتوافق','أدوات ترويج إضافية'],
   ARRAY['Gestion avancée du stock et des demandes','Statistiques d’engagement','Outils pièces et compatibilité','Outils promotionnels supplémentaires'],
   ARRAY['seller','repair_shop','technician'], 2),
  ('business', 'الأعمال', 'Business', 299,
   ARRAY['عدة مستخدمين أو فروع','تقارير متقدمة','إدارة تجارية موسعة','أولوية دعم'],
   ARRAY['Plusieurs utilisateurs ou succursales','Rapports avancés','Gestion commerciale étendue','Assistance prioritaire'],
   ARRAY['seller','repair_shop','technician'], 3)
ON CONFLICT (id) DO UPDATE SET
  name_ar = EXCLUDED.name_ar,
  name_fr = EXCLUDED.name_fr,
  monthly_price_mad = EXCLUDED.monthly_price_mad,
  features_ar = EXCLUDED.features_ar,
  features_fr = EXCLUDED.features_fr,
  eligible_user_types = EXCLUDED.eligible_user_types,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

CREATE TABLE IF NOT EXISTS public.subscription_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id text NOT NULL REFERENCES public.subscription_plans(id),
  user_type text NOT NULL CHECK (user_type IN ('seller','repair_shop','technician')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id),
  admin_note text
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_plans_public_active_read ON public.subscription_plans;
CREATE POLICY subscription_plans_public_active_read
  ON public.subscription_plans FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS subscription_requests_owner_read ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_read
  ON public.subscription_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS subscription_requests_owner_insert ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_insert
  ON public.subscription_requests FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
    AND admin_note IS NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles profile
      WHERE profile.id = auth.uid()
        AND profile.user_type = user_type
    )
    AND EXISTS (
      SELECT 1 FROM public.subscription_plans p
      WHERE p.id = plan_id
        AND p.is_active
        AND user_type = ANY(p.eligible_user_types)
    )
  );

DROP POLICY IF EXISTS subscription_requests_owner_cancel ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_cancel
  ON public.subscription_requests FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND status = 'pending')
  WITH CHECK (auth.uid() = user_id AND status = 'cancelled');

DROP POLICY IF EXISTS subscription_requests_admin_all ON public.subscription_requests;
CREATE POLICY subscription_requests_admin_all
  ON public.subscription_requests FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON public.subscription_plans TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.subscription_requests TO authenticated;
REVOKE ALL ON public.subscription_requests FROM anon;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_requests_one_pending_per_owner
  ON public.subscription_requests (user_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_subscription_requests_owner_date
  ON public.subscription_requests (user_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscription_requests_status_date
  ON public.subscription_requests (status, requested_at DESC);
