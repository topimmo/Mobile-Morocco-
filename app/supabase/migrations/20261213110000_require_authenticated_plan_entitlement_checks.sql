-- Do not treat anonymous JWTs (auth.uid() IS NULL) as trusted maintenance traffic.
CREATE OR REPLACE FUNCTION public.enforce_subscription_item_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_owner uuid; v_plan_id text := 'free'; v_limit integer := 10; v_count integer := 0;
BEGIN
 IF NEW.status NOT IN ('pending','approved','hidden') THEN RETURN NEW; END IF;
 SELECT s.user_id INTO v_owner FROM public.stores s WHERE s.id=NEW.store_id;
 IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found' USING ERRCODE='23503'; END IF;
 IF current_setting('request.jwt.claim.role',true)='service_role' OR public.is_admin() THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 IF auth.uid()<>v_owner THEN RAISE EXCEPTION 'store_owner_mismatch' USING ERRCODE='42501'; END IF;
 SELECT sub.plan_id INTO v_plan_id FROM public.subscriptions sub
  WHERE sub.user_id=v_owner AND sub.status='active' AND (sub.end_date IS NULL OR sub.end_date>now())
  ORDER BY sub.start_date DESC LIMIT 1;
 IF v_plan_id IS NULL OR v_plan_id NOT IN ('free','starter','pro','business') THEN v_plan_id:='free'; END IF;
 SELECT sp.max_active_items INTO v_limit FROM public.subscription_plans sp WHERE sp.id=v_plan_id AND sp.is_active=true;
 IF v_limit IS NULL THEN v_limit:=10; END IF;
 SELECT count(*)::integer INTO v_count FROM public.items i
  WHERE i.store_id=NEW.store_id AND i.status IN ('pending','approved','hidden')
    AND (TG_OP='INSERT' OR i.id<>NEW.id);
 IF v_count>=v_limit THEN
  RAISE EXCEPTION 'subscription_item_limit_reached:%:%',v_count,v_limit USING ERRCODE='23514',
   HINT='Upgrade the business subscription to publish more active products.';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_subscription_item_limit() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.enforce_inventory_subscription_entitlement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_owner uuid; v_plan_id text := 'free'; v_inventory_enabled boolean := false;
BEGIN
 IF TG_OP='INSERT' AND NEW.stock_quantity IS NULL AND NEW.low_stock_threshold=2 AND NEW.sku IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND NEW.stock_quantity IS NOT DISTINCT FROM OLD.stock_quantity
  AND NEW.low_stock_threshold IS NOT DISTINCT FROM OLD.low_stock_threshold
  AND NEW.sku IS NOT DISTINCT FROM OLD.sku THEN RETURN NEW; END IF;
 SELECT s.user_id INTO v_owner FROM public.stores s WHERE s.id=NEW.store_id;
 IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found' USING ERRCODE='23503'; END IF;
 IF current_setting('request.jwt.claim.role',true)='service_role' OR public.is_admin() THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE='42501'; END IF;
 IF auth.uid()<>v_owner THEN RAISE EXCEPTION 'store_owner_mismatch' USING ERRCODE='42501'; END IF;
 SELECT sub.plan_id INTO v_plan_id FROM public.subscriptions sub
  WHERE sub.user_id=v_owner AND sub.status='active' AND (sub.end_date IS NULL OR sub.end_date>now())
  ORDER BY sub.start_date DESC LIMIT 1;
 IF v_plan_id IS NULL OR v_plan_id NOT IN ('free','starter','pro','business') THEN v_plan_id:='free'; END IF;
 SELECT sp.inventory_enabled INTO v_inventory_enabled FROM public.subscription_plans sp
  WHERE sp.id=v_plan_id AND sp.is_active=true;
 IF COALESCE(v_inventory_enabled,false)=false THEN
  RAISE EXCEPTION 'inventory_feature_requires_pro_plan' USING ERRCODE='42501',
   HINT='Inventory management is available on Pro and Business plans.';
 END IF;
 RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_inventory_subscription_entitlement() FROM PUBLIC,anon,authenticated;
