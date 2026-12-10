-- Two-stage commercial advertising workflow:
-- 1) advertiser submits creative/placement request without paying;
-- 2) admin prevalidates, advertiser pays by bank transfer and uploads proof;
-- 3) admin verifies payment and publishes the campaign.
-- Payment coordinates are admin-managed and remain disabled until verified.

BEGIN;

CREATE TABLE IF NOT EXISTS public.commercial_ad_payment_instructions (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  bank_name text NOT NULL DEFAULT '',
  beneficiary_name text NOT NULL DEFAULT '',
  rib text NOT NULL DEFAULT '',
  iban text,
  instructions_ar text,
  instructions_fr text,
  is_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.commercial_ad_payment_instructions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.commercial_ad_payment_instructions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.commercial_ad_payment_instructions TO authenticated;

DROP POLICY IF EXISTS commercial_ad_payment_instructions_admin_all ON public.commercial_ad_payment_instructions;
CREATE POLICY commercial_ad_payment_instructions_admin_all
ON public.commercial_ad_payment_instructions
FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS commercial_ad_payment_instructions_enabled_read ON public.commercial_ad_payment_instructions;
CREATE POLICY commercial_ad_payment_instructions_enabled_read
ON public.commercial_ad_payment_instructions
FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR (
    is_enabled = true
    AND EXISTS (
      SELECT 1 FROM public.ad_campaigns c
      WHERE c.advertiser_id = (SELECT auth.uid())
        AND c.status = 'preapproved'
        AND c.payment_status = 'pending'
    )
  )
);

ALTER TABLE public.ad_payment_submissions
  ADD COLUMN IF NOT EXISTS payment_reference text;

ALTER TABLE public.ad_payment_submissions
  DROP CONSTRAINT IF EXISTS ad_payment_reference_length;
ALTER TABLE public.ad_payment_submissions
  ADD CONSTRAINT ad_payment_reference_length
  CHECK (payment_reference IS NULL OR length(payment_reference) <= 100);

ALTER TABLE public.ad_campaigns
  DROP CONSTRAINT IF EXISTS ad_campaigns_status_check;
ALTER TABLE public.ad_campaigns
  ADD CONSTRAINT ad_campaigns_status_check
  CHECK (status = ANY (ARRAY[
    'draft','submitted','pending_review','preapproved','approved',
    'active','expired','rejected','paused','completed'
  ]));

-- Allow only the secure booking RPC to create a pending preapproval request.
-- Allow only the payment-proof RPC to move a preapproved campaign to uploaded.
CREATE OR REPLACE FUNCTION private.enforce_campaign_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.advertiser_id = auth.uid()
       AND NEW.package_id IS NOT NULL
       AND NEW.status = 'pending_review'
       AND NEW.payment_status = 'pending'
       AND NEW.payment_method IS NULL
       AND NEW.payment_proof_url IS NULL
       AND NEW.total_impressions = 0
       AND NEW.total_clicks = 0 THEN
      RETURN NEW;
    END IF;

    -- Preserve campaigns submitted through the previous payment-first flow.
    IF NEW.advertiser_id = auth.uid()
       AND NEW.package_id IS NOT NULL
       AND NEW.status = 'pending_review'
       AND NEW.payment_status = 'uploaded'
       AND NEW.total_impressions = 0
       AND NEW.total_clicks = 0
       AND NEW.payment_proof_url ~ (
         '^' || auth.uid()::text || '/' || NEW.id::text || '/proof[.](jpg|jpeg|png|webp|pdf)$'
       ) THEN
      RETURN NEW;
    END IF;

    NEW.status := 'draft';
    NEW.payment_status := 'pending';
    NEW.total_impressions := 0;
    NEW.total_clicks := 0;
  ELSE
    IF OLD.status = 'preapproved'
       AND NEW.status = OLD.status
       AND OLD.payment_status = 'pending'
       AND NEW.payment_status = 'uploaded'
       AND NEW.advertiser_id = auth.uid()
       AND NEW.payment_method = 'bank_transfer'
       AND NEW.payment_proof_url ~ (
         '^' || auth.uid()::text || '/' || OLD.id::text || '/proof[.](jpg|jpeg|png|webp|pdf)$'
       )
       AND EXISTS (
         SELECT 1
         FROM public.ad_payment_submissions p
         WHERE p.campaign_id = OLD.id
           AND p.advertiser_id = auth.uid()
           AND p.proof_path = NEW.payment_proof_url
           AND p.status = 'pending'
       ) THEN
      RETURN NEW;
    END IF;

    NEW.status := OLD.status;
    NEW.payment_status := OLD.payment_status;
    NEW.payment_method := OLD.payment_method;
    NEW.payment_proof_url := OLD.payment_proof_url;
    NEW.total_impressions := OLD.total_impressions;
    NEW.total_clicks := OLD.total_clicks;
  END IF;

  RETURN NEW;
END;
$function$;

-- A proof may be submitted only after the campaign has passed the first review.
CREATE OR REPLACE FUNCTION private.prepare_ad_payment_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  campaign_owner uuid;
  campaign_price numeric(12,2);
  campaign_status text;
  campaign_payment_status text;
BEGIN
  SELECT c.advertiser_id, c.price_amount_mad, c.status, c.payment_status
    INTO campaign_owner, campaign_price, campaign_status, campaign_payment_status
  FROM public.ad_campaigns c
  WHERE c.id = NEW.campaign_id;

  IF NOT FOUND OR campaign_owner <> (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Campaign not found or not owned by the current advertiser';
  END IF;

  IF campaign_price IS NULL OR campaign_price <= 0 THEN
    RAISE EXCEPTION 'A priced advertising package must be selected before payment';
  END IF;

  IF campaign_status <> 'preapproved' OR campaign_payment_status <> 'pending' THEN
    RAISE EXCEPTION 'Campaign must pass preliminary approval before payment';
  END IF;

  IF split_part(NEW.proof_path, '/', 1) <> campaign_owner::text
     OR split_part(NEW.proof_path, '/', 2) <> NEW.campaign_id::text
     OR NEW.proof_path !~ (
       '^' || campaign_owner::text || '/' || NEW.campaign_id::text || '/proof[.](jpg|jpeg|png|webp|pdf)$'
     ) THEN
    RAISE EXCEPTION 'Invalid payment proof storage path';
  END IF;

  NEW.advertiser_id := campaign_owner;
  NEW.amount_mad := campaign_price;
  NEW.status := 'pending';
  NEW.reviewed_by := NULL;
  NEW.reviewed_at := NULL;
  NEW.admin_note := NULL;
  RETURN NEW;
END;
$function$;

-- Phase one: reserve the selected slot/date range and submit the creative for review.
-- Payment proof must be NULL here; payment starts only after preapproval.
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

  IF p_page IS DISTINCT FROM 'home' OR p_slot IS NULL OR p_slot NOT IN ('top','bottom') THEN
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

-- Phase two: advertiser submits bank-transfer proof after preapproval.
CREATE OR REPLACE FUNCTION private.submit_commercial_ad_payment_proof(
  p_campaign_id uuid,
  p_payment_method text,
  p_payment_reference text,
  p_payment_proof_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_campaign public.ad_campaigns%ROWTYPE;
  v_payment_id uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_campaign_id IS NULL THEN RAISE EXCEPTION 'Campaign identifier is required'; END IF;
  IF p_payment_method IS DISTINCT FROM 'bank_transfer' THEN RAISE EXCEPTION 'Unsupported payment method'; END IF;
  IF p_payment_reference IS NOT NULL AND length(p_payment_reference) > 100 THEN
    RAISE EXCEPTION 'Payment reference is too long';
  END IF;

  SELECT * INTO v_campaign
  FROM public.ad_campaigns
  WHERE id = p_campaign_id AND advertiser_id = v_user
  FOR UPDATE;

  IF NOT FOUND OR v_campaign.status <> 'preapproved' OR v_campaign.payment_status <> 'pending' THEN
    RAISE EXCEPTION 'Campaign must be preapproved and awaiting payment';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.commercial_ad_payment_instructions
    WHERE id = true AND is_enabled = true AND length(btrim(rib)) > 0
      AND length(btrim(bank_name)) > 0 AND length(btrim(beneficiary_name)) > 0
  ) THEN RAISE EXCEPTION 'Bank transfer instructions are not configured'; END IF;

  IF p_payment_proof_path IS NULL OR length(p_payment_proof_path) > 300
     OR p_payment_proof_path !~ (
       '^' || v_user::text || '/' || p_campaign_id::text || '/proof[.](jpg|jpeg|png|webp|pdf)$'
     ) THEN RAISE EXCEPTION 'Invalid payment proof storage path'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'commercial-ad-payment-proofs'
      AND o.name = p_payment_proof_path AND o.owner_id = v_user::text
  ) THEN RAISE EXCEPTION 'Payment proof must be uploaded before submission'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.ad_payment_submissions p
    WHERE p.campaign_id = p_campaign_id AND p.status IN ('pending','verified')
  ) THEN RAISE EXCEPTION 'A payment proof is already awaiting review or has been verified'; END IF;

  IF NOT private.consume_public_write_limit('commercial-ad-payment-proof', v_user, 5, 86400) THEN
    RAISE EXCEPTION 'Payment proof submission rate limit reached';
  END IF;

  INSERT INTO public.ad_payment_submissions(
    campaign_id,advertiser_id,amount_mad,payment_method,payment_reference,proof_path,status
  ) VALUES (
    p_campaign_id,v_user,v_campaign.price_amount_mad,'bank_transfer',
    NULLIF(btrim(coalesce(p_payment_reference,'')),''),p_payment_proof_path,'pending'
  ) RETURNING id INTO v_payment_id;

  UPDATE public.ad_campaigns
  SET payment_method = 'bank_transfer',
      payment_proof_url = p_payment_proof_path,
      payment_status = 'uploaded'
  WHERE id = p_campaign_id;

  RETURN v_payment_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.submit_commercial_ad_payment_proof(
  p_campaign_id uuid,
  p_payment_method text,
  p_payment_reference text,
  p_payment_proof_path text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.submit_commercial_ad_payment_proof(
    p_campaign_id, p_payment_method, p_payment_reference, p_payment_proof_path
  );
$function$;

REVOKE ALL ON FUNCTION private.submit_commercial_ad_payment_proof(uuid,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.submit_commercial_ad_payment_proof(uuid,text,text,text) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_commercial_ad_payment_proof(uuid,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_commercial_ad_payment_proof(uuid,text,text,text) TO authenticated;

-- Admin review: preapprove creative first, verify payment second, publish last.
CREATE OR REPLACE FUNCTION public.admin_review_commercial_ad_campaign(
  p_campaign_id uuid,
  p_action text,
  p_admin_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v_campaign public.ad_campaigns%ROWTYPE;
  v_payment public.ad_payment_submissions%ROWTYPE;
  v_booking public.ad_bookings%ROWTYPE;
BEGIN
  IF v_admin IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  SELECT * INTO v_campaign
  FROM public.ad_campaigns
  WHERE id = p_campaign_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Campaign not found'; END IF;

  SELECT * INTO v_booking
  FROM public.ad_bookings
  WHERE campaign_id = p_campaign_id
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF p_action = 'preapprove' THEN
    IF v_campaign.status <> 'pending_review' OR v_campaign.payment_status <> 'pending' THEN
      RAISE EXCEPTION 'Campaign is not awaiting preliminary approval';
    END IF;
    IF EXISTS (SELECT 1 FROM public.ad_payment_submissions WHERE campaign_id = p_campaign_id) THEN
      RAISE EXCEPTION 'Payment must not be submitted before preliminary approval';
    END IF;
    IF v_booking.id IS NULL OR v_booking.status <> 'pending' THEN
      RAISE EXCEPTION 'Pending placement reservation not found';
    END IF;
    IF v_campaign.start_date < CURRENT_DATE OR v_campaign.end_date < v_campaign.start_date THEN
      RAISE EXCEPTION 'Campaign dates are invalid';
    END IF;
    IF v_campaign.price_amount_mad IS NULL OR v_campaign.package_id IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM public.ad_pricing_packages p
         WHERE p.id = v_campaign.package_id AND p.is_active = true
           AND p.slot = v_campaign.slot
           AND p.duration_days = v_campaign.duration_days
           AND p.price_mad = v_campaign.price_amount_mad
       ) THEN
      RAISE EXCEPTION 'Campaign pricing package is no longer valid';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.banner_slots s
      WHERE s.page = v_booking.page AND s.slot = v_booking.slot
        AND s.is_active = true AND s.sales_enabled = true AND s.verified_at IS NOT NULL
    ) THEN RAISE EXCEPTION 'Selected advertising placement is no longer available'; END IF;
    IF v_campaign.target_url !~ '^https://[^[:space:]]+$'
       OR COALESCE(v_campaign.banner_desktop_url,'') !~ '^https://[^[:space:]]+$'
       OR COALESCE(v_campaign.banner_mobile_url,'') !~ '^https://[^[:space:]]+$' THEN
      RAISE EXCEPTION 'Campaign creative links must use HTTPS';
    END IF;
    UPDATE public.ad_campaigns SET status = 'preapproved' WHERE id = p_campaign_id;
    RETURN;
  END IF;

  SELECT * INTO v_payment
  FROM public.ad_payment_submissions
  WHERE campaign_id = p_campaign_id
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF p_action = 'verify' THEN
    IF v_campaign.status <> 'preapproved' OR v_campaign.payment_status <> 'uploaded'
       OR NOT FOUND OR v_payment.status <> 'pending' THEN
      RAISE EXCEPTION 'A preapproved campaign with a pending payment proof is required';
    END IF;
    IF v_payment.amount_mad <> v_campaign.price_amount_mad THEN
      RAISE EXCEPTION 'Payment amount does not match campaign price';
    END IF;
    UPDATE public.ad_payment_submissions
      SET status = 'verified', reviewed_by = v_admin, reviewed_at = pg_catalog.now(),
          admin_note = NULLIF(pg_catalog.btrim(COALESCE(p_admin_note,'')),'')
      WHERE id = v_payment.id;
    UPDATE public.ad_campaigns SET payment_status = 'verified' WHERE id = p_campaign_id;
    RETURN;

  ELSIF p_action = 'publish' THEN
    IF v_campaign.status <> 'preapproved' OR v_campaign.payment_status <> 'verified'
       OR NOT FOUND OR v_payment.status <> 'verified' THEN
      RAISE EXCEPTION 'Preapproval and verified payment are required before publication';
    END IF;
    IF v_campaign.start_date < CURRENT_DATE OR v_campaign.end_date < v_campaign.start_date THEN
      RAISE EXCEPTION 'Campaign dates are invalid';
    END IF;
    IF v_campaign.price_amount_mad IS NULL OR v_payment.amount_mad <> v_campaign.price_amount_mad THEN
      RAISE EXCEPTION 'Payment amount does not match campaign price';
    END IF;
    IF v_campaign.target_url !~ '^https://[^[:space:]]+$'
       OR COALESCE(v_campaign.banner_desktop_url,'') !~ '^https://[^[:space:]]+$'
       OR COALESCE(v_campaign.banner_mobile_url,'') !~ '^https://[^[:space:]]+$' THEN
      RAISE EXCEPTION 'Campaign creative links must use HTTPS';
    END IF;
    IF v_booking.id IS NULL OR v_booking.status <> 'pending' THEN
      RAISE EXCEPTION 'Pending booking not found';
    END IF;
    UPDATE public.ad_bookings SET status = 'confirmed' WHERE id = v_booking.id;
    UPDATE public.ad_campaigns SET status = 'active' WHERE id = p_campaign_id;
    RETURN;

  ELSIF p_action = 'reject' THEN
    IF v_campaign.status = 'active' THEN
      RAISE EXCEPTION 'An active campaign cannot be rejected';
    END IF;
    IF v_payment.id IS NOT NULL AND v_payment.status IN ('pending','verified') THEN
      UPDATE public.ad_payment_submissions
        SET status = 'rejected', reviewed_by = v_admin, reviewed_at = pg_catalog.now(),
            admin_note = NULLIF(pg_catalog.btrim(COALESCE(p_admin_note,'')),'')
        WHERE id = v_payment.id;
    END IF;
    UPDATE public.ad_bookings SET status = 'cancelled'
    WHERE campaign_id = p_campaign_id AND status = 'pending';
    UPDATE public.ad_campaigns
    SET status = 'rejected', payment_status = 'rejected'
    WHERE id = p_campaign_id;
    RETURN;
  END IF;

  RAISE EXCEPTION 'Unsupported review action';
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_review_commercial_ad_campaign(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_commercial_ad_campaign(uuid,text,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
