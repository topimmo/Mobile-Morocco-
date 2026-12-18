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
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_campaign_id IS NULL OR p_booking_id IS NULL THEN RAISE EXCEPTION 'Campaign and booking identifiers are required'; END IF;
  IF p_payment_proof_path IS NOT NULL THEN RAISE EXCEPTION 'Payment proof is accepted only after preliminary approval'; END IF;
  IF length(btrim(coalesce(p_title,''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invalid campaign title'; END IF;
  IF length(coalesce(p_description,'')) > 1000 THEN RAISE EXCEPTION 'Campaign description is too long'; END IF;

  -- Accept every configured page, not only the homepage. The inventory
  -- lookup below remains the authority for whether a page/slot can be sold.
  IF p_page IS NULL OR length(btrim(p_page)) NOT BETWEEN 1 AND 80
     OR p_slot IS NULL OR p_slot NOT IN ('top','bottom') THEN
    RAISE EXCEPTION 'Unsupported premium placement';
  END IF;

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_start_date < current_date OR p_end_date < p_start_date THEN
    RAISE EXCEPTION 'Invalid campaign dates';
  END IF;

  v_days := p_end_date - p_start_date + 1;
  SELECT * INTO v_package
  FROM public.ad_pricing_packages
  WHERE is_active = true AND slot = p_slot AND duration_days = v_days
    AND code LIKE 'company_banner_%'
  LIMIT 1;

  IF NOT FOUND THEN RAISE EXCEPTION 'No exact-duration package exists for this placement'; END IF;
  v_price := v_package.price_mad;
  IF p_fixed_total IS NULL OR p_fixed_total IS DISTINCT FROM v_price THEN
    RAISE EXCEPTION 'Client amount does not match the server price';
  END IF;

  -- Manual bank transfer stays fail-closed until real account details exist.
  IF NOT EXISTS (
    SELECT 1
    FROM public.commercial_ad_payment_instructions
    WHERE id = true
      AND is_enabled = true
      AND length(btrim(coalesce(bank_name, ''))) > 0
      AND length(btrim(coalesce(beneficiary_name, ''))) > 0
      AND length(btrim(coalesce(rib, ''))) > 0
  ) THEN
    RAISE EXCEPTION 'Bank transfer instructions are not configured';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.banner_slots
    WHERE page = p_page AND slot = p_slot AND is_active = true
      AND sales_enabled = true AND verified_at IS NOT NULL
  ) THEN RAISE EXCEPTION 'Placement is not available for sale'; END IF;

  IF p_target_url IS NULL OR length(p_target_url) > 2048
     OR p_target_url !~ '^https://[^[:space:]]+$'
     OR p_banner_desktop_url IS NULL OR length(p_banner_desktop_url) > 2048
     OR p_banner_desktop_url !~ '^https://[^[:space:]]+$'
     OR p_banner_mobile_url IS NULL OR length(p_banner_mobile_url) > 2048
     OR p_banner_mobile_url !~ '^https://[^[:space:]]+$' THEN
    RAISE EXCEPTION 'All campaign URLs must use HTTPS and stay within 2048 characters';
  END IF;

  IF NOT private.consume_public_write_limit('commercial-ad-booking', v_user, 5, 86400) THEN
    RAISE EXCEPTION 'Campaign submission rate limit reached';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('commercial-ad-booking:' || p_page || ':' || p_slot, 0)
  );

  IF EXISTS (
    SELECT 1 FROM public.ad_bookings b
    WHERE b.page = p_page AND b.slot = p_slot
      AND b.status IN ('pending','confirmed')
      AND pg_catalog.daterange(b.start_date,b.end_date,'[]')
          && pg_catalog.daterange(p_start_date,p_end_date,'[]')
  ) THEN RAISE EXCEPTION 'Placement is already reserved for the selected dates'; END IF;

  INSERT INTO public.ad_campaigns(
    id,advertiser_id,title,description,target_url,banner_desktop_url,banner_mobile_url,
    slot,duration_days,start_date,end_date,status,payment_method,payment_proof_url,
    payment_status,package_id,price_amount_mad,price_currency
  ) VALUES (
    p_campaign_id,v_user,btrim(p_title),nullif(btrim(coalesce(p_description,'')),''),
    p_target_url,p_banner_desktop_url,p_banner_mobile_url,p_slot,v_days,p_start_date,p_end_date,
    'pending_review',NULL,NULL,'pending',v_package.id,v_price,'MAD'
  );

  INSERT INTO public.ad_bookings(
    id,campaign_id,page,slot,start_date,end_date,status,price_amount_mad,price_currency
  ) VALUES (
    p_booking_id,p_campaign_id,p_page,p_slot,p_start_date,p_end_date,'pending',v_price,'MAD'
  );

  RETURN p_campaign_id;
END;
$function$;
