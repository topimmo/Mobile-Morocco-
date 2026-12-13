ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS inventory_enabled boolean NOT NULL DEFAULT false;

UPDATE public.subscription_plans
SET inventory_enabled = (id IN ('pro','business')), updated_at = now()
WHERE id IN ('free','starter','pro','business');

ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS stock_quantity integer,
  ADD COLUMN IF NOT EXISTS low_stock_threshold integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS sku text;

ALTER TABLE public.items
  ADD CONSTRAINT items_stock_quantity_nonnegative CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
  ADD CONSTRAINT items_low_stock_threshold_nonnegative CHECK (low_stock_threshold >= 0);

CREATE OR REPLACE FUNCTION public.enforce_inventory_subscription_entitlement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_owner uuid; v_plan_id text := 'free'; v_inventory_enabled boolean := false;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.stock_quantity IS NOT DISTINCT FROM OLD.stock_quantity
     AND NEW.low_stock_threshold IS NOT DISTINCT FROM OLD.low_stock_threshold
     AND NEW.sku IS NOT DISTINCT FROM OLD.sku THEN RETURN NEW; END IF;
  SELECT s.user_id INTO v_owner FROM public.stores s WHERE s.id = NEW.store_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found' USING ERRCODE = '23503'; END IF;
  IF auth.uid() IS NULL OR public.is_admin() THEN RETURN NEW; END IF;
  IF auth.uid() <> v_owner THEN RAISE EXCEPTION 'store_owner_mismatch' USING ERRCODE = '42501'; END IF;
  SELECT sub.plan_id INTO v_plan_id FROM public.subscriptions sub
   WHERE sub.user_id = v_owner AND sub.status = 'active'
     AND (sub.end_date IS NULL OR sub.end_date > now())
   ORDER BY sub.start_date DESC LIMIT 1;
  IF v_plan_id IS NULL OR v_plan_id NOT IN ('free','starter','pro','business') THEN v_plan_id := 'free'; END IF;
  SELECT sp.inventory_enabled INTO v_inventory_enabled FROM public.subscription_plans sp
   WHERE sp.id = v_plan_id AND sp.is_active = true;
  IF COALESCE(v_inventory_enabled, false) = false THEN
    RAISE EXCEPTION 'inventory_feature_requires_pro_plan' USING ERRCODE = '42501',
      HINT = 'Inventory management is available on Pro and Business plans.';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_inventory_subscription_entitlement() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS enforce_inventory_subscription_entitlement ON public.items;
CREATE TRIGGER enforce_inventory_subscription_entitlement
BEFORE UPDATE OF stock_quantity, low_stock_threshold, sku ON public.items
FOR EACH ROW EXECUTE FUNCTION public.enforce_inventory_subscription_entitlement();
