-- Isolate privileged public analytics counter implementations from the exposed API.
-- Public RPC names and signatures stay unchanged for existing frontend callers.
-- Their wrappers become SECURITY INVOKER and delegate to tightly allowlisted
-- SECURITY DEFINER functions in the non-exposed private schema.

BEGIN;

CREATE OR REPLACE FUNCTION private.bump_public_counter(
  p_table text,
  p_id uuid,
  p_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_column text;
  v_limit integer;
  v_target_valid boolean;
BEGIN
  v_column := CASE p_type
    WHEN 'view' THEN 'view_count'
    WHEN 'whatsapp' THEN 'whatsapp_clicks'
    WHEN 'phone' THEN 'phone_clicks'
    ELSE NULL
  END;

  IF v_column IS NULL
     OR p_table NOT IN ('stores', 'items', 'repair_services', 'repair_shops', 'listings')
     OR p_id IS NULL THEN
    RETURN;
  END IF;

  EXECUTE format(
    'SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1 AND status = ''approved'')',
    p_table
  ) INTO v_target_valid USING p_id;

  IF NOT COALESCE(v_target_valid, false) THEN
    RETURN;
  END IF;

  v_limit := CASE WHEN p_type = 'view' THEN 30 ELSE 10 END;

  IF NOT private.consume_public_write_limit(
    'counter:' || p_table || ':' || p_type,
    p_id,
    v_limit,
    60
  ) THEN
    RETURN;
  END IF;

  EXECUTE format(
    'UPDATE public.%I SET %I = COALESCE(%I, 0) + 1 WHERE id = $1 AND status = ''approved''',
    p_table, v_column, v_column
  ) USING p_id;
END;
$function$;

CREATE OR REPLACE FUNCTION private.bump_public_ad_counter(
  p_ad_id uuid,
  p_event_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_limit integer;
BEGIN
  IF p_ad_id IS NULL OR p_event_type NOT IN ('click', 'impression') THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.ads
    WHERE id = p_ad_id AND is_active = true
  ) THEN
    RETURN;
  END IF;

  v_limit := CASE WHEN p_event_type = 'click' THEN 10 ELSE 40 END;

  IF NOT private.consume_public_write_limit(
    'ad_' || p_event_type,
    p_ad_id,
    v_limit,
    60
  ) THEN
    RETURN;
  END IF;

  IF p_event_type = 'click' THEN
    UPDATE public.ads
    SET clicks = COALESCE(clicks, 0) + 1
    WHERE id = p_ad_id AND is_active = true;
  ELSE
    UPDATE public.ads
    SET impressions = COALESCE(impressions, 0) + 1
    WHERE id = p_ad_id AND is_active = true;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION private.bump_public_counter(text, uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.bump_public_ad_counter(uuid, text)
  FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA private TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bump_public_counter(text, uuid, text)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bump_public_ad_counter(uuid, text)
  TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.increment_item_counter(p_item_id uuid, p_counter_type text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_counter('items', p_item_id, p_counter_type) $function$;

CREATE OR REPLACE FUNCTION public.increment_listing_view(p_listing_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_counter('listings', p_listing_id, 'view') $function$;

CREATE OR REPLACE FUNCTION public.increment_service_counter(p_service_id uuid, p_counter_type text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_counter('repair_services', p_service_id, p_counter_type) $function$;

CREATE OR REPLACE FUNCTION public.increment_shop_counter(p_shop_id uuid, p_counter_type text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_counter('repair_shops', p_shop_id, p_counter_type) $function$;

CREATE OR REPLACE FUNCTION public.increment_store_counter(p_store_id uuid, p_counter_type text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_counter('stores', p_store_id, p_counter_type) $function$;

CREATE OR REPLACE FUNCTION public.increment_ad_click(p_ad_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_ad_counter(p_ad_id, 'click') $function$;

CREATE OR REPLACE FUNCTION public.increment_ad_impression(p_ad_id uuid)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $function$ SELECT private.bump_public_ad_counter(p_ad_id, 'impression') $function$;

NOTIFY pgrst, 'reload schema';
COMMIT;
