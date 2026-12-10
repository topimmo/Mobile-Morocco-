-- Move privileged admin, ownership and commercial booking implementations into
-- the non-exposed private schema. Keep SECURITY INVOKER wrappers for existing
-- application and RLS callers. No anonymous RPC execution is allowed.

BEGIN;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE(
    (SELECT p.is_admin FROM public.profiles AS p WHERE p.id = (SELECT auth.uid())),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.is_admin();
$function$;

CREATE OR REPLACE FUNCTION private.owns_store(target_store_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.stores AS s
    WHERE s.id = target_store_id
      AND s.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.owns_store(target_store_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.owns_store(target_store_id);
$function$;

CREATE OR REPLACE FUNCTION private.submit_commercial_ad_booking(
  p_campaign_id uuid,
  p_booking_id uuid,
  p_title text,
  p_description text,
  p_page text,
  p_slot text,
  p_target_url text,
  p_banner_desktop_url text,
  p_banner_mobile_url text,
  p_start_date date,
  p_end_date date,
  p_fixed_total numeric,
  p_payment_proof_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_days integer;
  v_package public.ad_pricing_packages%ROWTYPE;
  v_price numeric(12,2);
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_campaign_id IS NULL OR p_booking_id IS NULL THEN
    RAISE EXCEPTION 'Campaign and booking identifiers are required';
  END IF;

  IF length(btrim(coalesce(p_title,''))) NOT BETWEEN 1 AND 120
     OR length(coalesce(p_description,'')) > 1000 THEN
    RAISE EXCEPTION 'Invalid campaign title or description';
  END IF;

  IF p_page IS DISTINCT FROM 'home'
     OR p_slot IS NULL OR p_slot NOT IN ('top','bottom') THEN
    RAISE EXCEPTION 'Unsupported premium placement';
  END IF;

  IF p_start_date IS NULL OR p_end_date IS NULL
     OR p_start_date < current_date OR p_end_date < p_start_date THEN
    RAISE EXCEPTION 'Invalid campaign dates';
  END IF;

  v_days := p_end_date - p_start_date + 1;

  SELECT * INTO v_package
  FROM public.ad_pricing_packages
  WHERE is_active = true AND slot = p_slot
    AND duration_days = v_days AND code LIKE 'company_banner_%'
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No exact-duration package exists for this placement';
  END IF;

  v_price := v_package.price_mad;
  IF p_fixed_total IS NULL OR p_fixed_total IS DISTINCT FROM v_price THEN
    RAISE EXCEPTION 'Client amount does not match the server price';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.banner_slots
    WHERE page = p_page AND slot = p_slot
      AND is_active = true AND sales_enabled = true AND verified_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Placement is not available for sale';
  END IF;

  IF p_target_url IS NULL OR length(p_target_url) > 2048
     OR p_target_url !~ '^https://[^[:space:]]+$'
     OR p_banner_desktop_url IS NULL OR length(p_banner_desktop_url) > 2048
     OR p_banner_desktop_url !~ '^https://[^[:space:]]+$'
     OR p_banner_mobile_url IS NULL OR length(p_banner_mobile_url) > 2048
     OR p_banner_mobile_url !~ '^https://[^[:space:]]+$' THEN
    RAISE EXCEPTION 'Campaign URLs must use HTTPS and stay within 2048 characters';
  END IF;

  IF p_payment_proof_path IS NULL OR length(p_payment_proof_path) > 300
     OR p_payment_proof_path !~ (
       '^' || v_user::text || '/' || p_campaign_id::text || '/proof[.](jpg|jpeg|png|webp|pdf)$'
     ) THEN
    RAISE EXCEPTION 'Invalid payment proof storage path';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'commercial-ad-payment-proofs'
      AND o.name = p_payment_proof_path AND o.owner_id = v_user::text
  ) THEN
    RAISE EXCEPTION 'Payment proof must be uploaded before campaign submission';
  END IF;

  IF NOT private.consume_public_write_limit('commercial-ad-booking', v_user, 5, 86400) THEN
    RAISE EXCEPTION 'Campaign submission rate limit reached';
  END IF;

  -- A database trigger serializes concurrent bookings and rejects overlaps.
  IF EXISTS (
    SELECT 1 FROM public.ad_bookings b
    WHERE b.page = p_page AND b.slot = p_slot
      AND b.status IN ('pending','confirmed')
      AND pg_catalog.daterange(b.start_date,b.end_date,'[]')
          && pg_catalog.daterange(p_start_date,p_end_date,'[]')
  ) THEN
    RAISE EXCEPTION 'Placement is already reserved for the selected dates';
  END IF;

  INSERT INTO public.ad_campaigns(
    id,advertiser_id,title,description,target_url,banner_desktop_url,banner_mobile_url,
    slot,duration_days,start_date,end_date,status,payment_method,payment_proof_url,
    payment_status,package_id,price_amount_mad,price_currency
  ) VALUES (
    p_campaign_id,v_user,btrim(p_title),nullif(btrim(coalesce(p_description,'')),''),
    p_target_url,p_banner_desktop_url,p_banner_mobile_url,p_slot,v_days,p_start_date,p_end_date,
    'pending_review','bank_transfer',p_payment_proof_path,'uploaded',
    v_package.id,v_price,'MAD'
  );

  INSERT INTO public.ad_bookings(
    id,campaign_id,page,slot,start_date,end_date,status,price_amount_mad,price_currency
  ) VALUES (
    p_booking_id,p_campaign_id,p_page,p_slot,p_start_date,p_end_date,'pending',v_price,'MAD'
  );

  INSERT INTO public.ad_payment_submissions(
    campaign_id,advertiser_id,amount_mad,payment_method,proof_path,status
  ) VALUES (
    p_campaign_id,v_user,v_price,'bank_transfer',p_payment_proof_path,'pending'
  );

  RETURN p_campaign_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_commercial_ad_booking(
  p_campaign_id uuid,
  p_booking_id uuid,
  p_title text,
  p_description text,
  p_page text,
  p_slot text,
  p_target_url text,
  p_banner_desktop_url text,
  p_banner_mobile_url text,
  p_start_date date,
  p_end_date date,
  p_fixed_total numeric,
  p_payment_proof_path text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.submit_commercial_ad_booking(
    p_campaign_id, p_booking_id, p_title, p_description, p_page, p_slot,
    p_target_url, p_banner_desktop_url, p_banner_mobile_url, p_start_date,
    p_end_date, p_fixed_total, p_payment_proof_path
  );
$function$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

REVOKE ALL ON FUNCTION private.owns_store(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.owns_store(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.owns_store(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owns_store(uuid) TO authenticated;

REVOKE ALL ON FUNCTION private.submit_commercial_ad_booking(uuid,uuid,text,text,text,text,text,text,text,date,date,numeric,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.submit_commercial_ad_booking(uuid,uuid,text,text,text,text,text,text,text,date,date,numeric,text) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_commercial_ad_booking(uuid,uuid,text,text,text,text,text,text,text,date,date,numeric,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_commercial_ad_booking(uuid,uuid,text,text,text,text,text,text,text,date,date,numeric,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
