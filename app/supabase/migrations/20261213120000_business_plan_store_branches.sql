ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS max_branches integer NOT NULL DEFAULT 0 CHECK (max_branches >= 0);
UPDATE public.subscription_plans
SET max_branches = CASE id WHEN 'business' THEN 5 ELSE 0 END,
    features_ar = CASE WHEN id='business' THEN array_append(features_ar,'حتى 5 فروع تجارية معزولة') ELSE features_ar END,
    features_fr = CASE WHEN id='business' THEN array_append(features_fr,'Jusqu’à 5 agences commerciales') ELSE features_fr END,
    updated_at=now()
WHERE id IN ('free','starter','pro','business');

CREATE TABLE IF NOT EXISTS public.store_branches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
 name_ar text NOT NULL CHECK (length(btrim(name_ar)) BETWEEN 2 AND 120),
 name_fr text NOT NULL CHECK (length(btrim(name_fr)) BETWEEN 2 AND 120),
 address_ar text,
 address_fr text,
 phone text,
 city_id uuid REFERENCES public.cities(id) ON DELETE SET NULL,
 is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_store_branches_store_id ON public.store_branches(store_id);
ALTER TABLE public.store_branches ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_active_business_subscription()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $function$
 SELECT EXISTS (
  SELECT 1 FROM public.subscriptions s
  WHERE s.user_id=auth.uid() AND s.plan_id='business' AND s.status='active'
   AND (s.end_date IS NULL OR s.end_date>now())
 );
$function$;
REVOKE ALL ON FUNCTION public.has_active_business_subscription() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_active_business_subscription() TO authenticated;

DROP POLICY IF EXISTS store_branches_owner_select ON public.store_branches;
CREATE POLICY store_branches_owner_select ON public.store_branches
 FOR SELECT TO authenticated USING (
  public.is_admin() OR (public.has_active_business_subscription()
   AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id=store_branches.store_id AND s.user_id=auth.uid()))
);
DROP POLICY IF EXISTS store_branches_owner_insert ON public.store_branches;
CREATE POLICY store_branches_owner_insert ON public.store_branches
 FOR INSERT TO authenticated WITH CHECK (
  public.is_admin() OR (public.has_active_business_subscription()
   AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id=store_branches.store_id AND s.user_id=auth.uid()))
);
DROP POLICY IF EXISTS store_branches_owner_update ON public.store_branches;
CREATE POLICY store_branches_owner_update ON public.store_branches
 FOR UPDATE TO authenticated USING (
  public.is_admin() OR (public.has_active_business_subscription()
   AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id=store_branches.store_id AND s.user_id=auth.uid()))
 ) WITH CHECK (
  public.is_admin() OR (public.has_active_business_subscription()
   AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id=store_branches.store_id AND s.user_id=auth.uid()))
);
DROP POLICY IF EXISTS store_branches_owner_delete ON public.store_branches;
CREATE POLICY store_branches_owner_delete ON public.store_branches
 FOR DELETE TO authenticated USING (
  public.is_admin() OR (public.has_active_business_subscription()
   AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id=store_branches.store_id AND s.user_id=auth.uid()))
);

CREATE OR REPLACE FUNCTION public.enforce_store_branch_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $function$
DECLARE v_owner uuid; v_limit integer:=0; v_plan_id text;
BEGIN
 SELECT s.user_id INTO v_owner FROM public.stores s WHERE s.id=NEW.store_id;
 IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found' USING ERRCODE='23503'; END IF;
 IF current_setting('request.jwt.claim.role',true)='service_role' OR public.is_admin() THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL OR auth.uid()<>v_owner THEN RAISE EXCEPTION 'store_owner_mismatch' USING ERRCODE='42501'; END IF;
 SELECT s.plan_id INTO v_plan_id FROM public.subscriptions s
 WHERE s.user_id=v_owner AND s.status='active' AND (s.end_date IS NULL OR s.end_date>now())
 ORDER BY s.start_date DESC LIMIT 1;
 SELECT p.max_branches INTO v_limit FROM public.subscription_plans p WHERE p.id=COALESCE(v_plan_id,'free') AND p.is_active=true;
 IF v_limit IS NULL THEN v_limit:=0; END IF;
 IF TG_OP='INSERT' THEN
  IF (SELECT count(*) FROM public.store_branches b WHERE b.store_id=NEW.store_id)>=v_limit THEN
   RAISE EXCEPTION 'subscription_branch_limit_reached:%',v_limit USING ERRCODE='23514';
  END IF;
 ELSIF NEW.store_id<>OLD.store_id THEN
  RAISE EXCEPTION 'branch_store_transfer_not_allowed' USING ERRCODE='42501';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_store_branch_limit() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS enforce_store_branch_limit ON public.store_branches;
CREATE TRIGGER enforce_store_branch_limit BEFORE INSERT OR UPDATE OF store_id ON public.store_branches
 FOR EACH ROW EXECUTE FUNCTION public.enforce_store_branch_limit();
