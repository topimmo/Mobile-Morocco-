-- Enforce subscription product quotas in PostgreSQL, not only in the UI.
-- Existing listings are never deleted or hidden when a plan changes.
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS max_active_items integer NOT NULL DEFAULT 10
  CHECK (max_active_items >= 0);

UPDATE public.subscription_plans
SET max_active_items = CASE id
  WHEN 'free' THEN 10
  WHEN 'starter' THEN 50
  WHEN 'pro' THEN 200
  WHEN 'business' THEN 1000
  ELSE max_active_items
END,
features_ar = CASE id
  WHEN 'free' THEN ARRAY['حتى 10 منتجات نشطة','صفحة نشاط أساسية','استقبال رسائل الزبائن']
  WHEN 'starter' THEN ARRAY['حتى 50 منتجاً نشطاً','صفحة متجر محسنة','إحصائيات الزيارات المتاحة']
  WHEN 'pro' THEN ARRAY['حتى 200 منتج نشط','إحصائيات المشاهدات والنقرات','إدارة موسعة للكتالوج']
  WHEN 'business' THEN ARRAY['حتى 1000 منتج نشط','إحصائيات المشاهدات والنقرات','سعة كبيرة للكتالوج التجاري']
  ELSE features_ar
END,
features_fr = CASE id
  WHEN 'free' THEN ARRAY['Jusqu’à 10 produits actifs','Page professionnelle de base','Réception des messages']
  WHEN 'starter' THEN ARRAY['Jusqu’à 50 produits actifs','Page boutique améliorée','Statistiques de visites disponibles']
  WHEN 'pro' THEN ARRAY['Jusqu’à 200 produits actifs','Statistiques des vues et clics','Gestion étendue du catalogue']
  WHEN 'business' THEN ARRAY['Jusqu’à 1 000 produits actifs','Statistiques des vues et clics','Grande capacité de catalogue professionnel']
  ELSE features_fr
END,
updated_at = now()
WHERE id IN ('free','starter','pro','business');

CREATE OR REPLACE FUNCTION public.enforce_subscription_item_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_owner uuid;
  v_plan_id text := 'free';
  v_limit integer := 10;
  v_count integer := 0;
BEGIN
  IF NEW.status NOT IN ('pending','approved','hidden') THEN
    RETURN NEW;
  END IF;

  SELECT s.user_id INTO v_owner
  FROM public.stores s
  WHERE s.id = NEW.store_id;

  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'store_not_found' USING ERRCODE = '23503';
  END IF;

  -- Service-role maintenance and trusted admin actions may bypass the quota.
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF auth.uid() <> v_owner THEN
    RAISE EXCEPTION 'store_owner_mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT sub.plan_id INTO v_plan_id
  FROM public.subscriptions sub
  WHERE sub.user_id = v_owner
    AND sub.status = 'active'
    AND (sub.end_date IS NULL OR sub.end_date > now())
  ORDER BY sub.start_date DESC
  LIMIT 1;

  IF v_plan_id IS NULL THEN
    SELECT p.subscription_type INTO v_plan_id
    FROM public.profiles p
    WHERE p.id = v_owner;
  END IF;

  IF v_plan_id NOT IN ('free','starter','pro','business') THEN
    v_plan_id := 'free';
  END IF;

  SELECT sp.max_active_items INTO v_limit
  FROM public.subscription_plans sp
  WHERE sp.id = v_plan_id AND sp.is_active = true;

  IF v_limit IS NULL THEN
    v_limit := 10;
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM public.items i
  WHERE i.store_id = NEW.store_id
    AND i.status IN ('pending','approved','hidden')
    AND (TG_OP = 'INSERT' OR i.id <> NEW.id);

  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'subscription_item_limit_reached:%:%', v_count, v_limit
      USING ERRCODE = '23514',
            HINT = 'Upgrade the business subscription to publish more active products.';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_subscription_item_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_subscription_item_limit ON public.items;
CREATE TRIGGER enforce_subscription_item_limit
BEFORE INSERT OR UPDATE OF store_id, status ON public.items
FOR EACH ROW
EXECUTE FUNCTION public.enforce_subscription_item_limit();

NOTIFY pgrst, 'reload schema';
