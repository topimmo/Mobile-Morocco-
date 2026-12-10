-- Repair commercial proof upload ordering and preserve paid campaigns in review.
-- The advertiser uploads the proof before the booking RPC creates the campaign.
-- Permit only a strict user/campaign/proof path, then verify ownership and existence in the RPC.

CREATE OR REPLACE FUNCTION private.enforce_campaign_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
    NEW.status := OLD.status;
    NEW.payment_status := OLD.payment_status;
    NEW.total_impressions := OLD.total_impressions;
    NEW.total_clicks := OLD.total_clicks;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_campaign_status ON public.ad_campaigns;
CREATE TRIGGER enforce_campaign_status
BEFORE INSERT OR UPDATE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.enforce_campaign_status();
REVOKE ALL ON FUNCTION private.enforce_campaign_status() FROM PUBLIC, anon, authenticated;
DROP FUNCTION IF EXISTS public.enforce_campaign_status();

CREATE OR REPLACE FUNCTION private.guard_commercial_ad_booking_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IN ('pending', 'confirmed') THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(NEW.page || ':' || NEW.slot, 0)
    );
    IF EXISTS (
      SELECT 1 FROM public.ad_bookings b
      WHERE b.page = NEW.page AND b.slot = NEW.slot
        AND b.status IN ('pending', 'confirmed')
        AND b.id IS DISTINCT FROM NEW.id
        AND pg_catalog.daterange(b.start_date, b.end_date, '[]')
            && pg_catalog.daterange(NEW.start_date, NEW.end_date, '[]')
    ) THEN
      RAISE EXCEPTION 'Placement is already reserved for the selected dates';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_commercial_ad_booking_overlap ON public.ad_bookings;
CREATE TRIGGER trg_guard_commercial_ad_booking_overlap
BEFORE INSERT OR UPDATE OF page, slot, start_date, end_date, status
ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.guard_commercial_ad_booking_overlap();
REVOKE ALL ON FUNCTION private.guard_commercial_ad_booking_overlap() FROM PUBLIC, anon, authenticated;
DROP FUNCTION IF EXISTS public.guard_commercial_ad_booking_overlap();

DROP POLICY IF EXISTS commercial_ad_proof_owner_upload ON storage.objects;
CREATE POLICY commercial_ad_proof_owner_upload
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'commercial-ad-payment-proofs'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  AND split_part(name, '/', 3) ~ '^proof[.](jpg|jpeg|png|webp|pdf)$'
);

CREATE OR REPLACE FUNCTION public.submit_commercial_ad_booking(
  p_campaign_id uuid, p_booking_id uuid, p_title text, p_description text,
  p_page text, p_slot text, p_target_url text, p_banner_desktop_url text,
  p_banner_mobile_url text, p_start_date date, p_end_date date,
  p_fixed_total numeric, p_payment_proof_path text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_days integer;
  v_package public.ad_pricing_packages%ROWTYPE;
  v_price numeric(12,2);
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF length(trim(coalesce(p_title,''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invalid campaign title'; END IF;
  IF p_page <> 'home' OR p_slot NOT IN ('top','bottom') THEN RAISE EXCEPTION 'Unsupported premium placement'; END IF;
  IF p_start_date < current_date OR p_end_date < p_start_date THEN RAISE EXCEPTION 'Invalid campaign dates'; END IF;

  v_days := p_end_date - p_start_date + 1;
  SELECT * INTO v_package FROM public.ad_pricing_packages
  WHERE is_active = true AND slot = p_slot AND duration_days = v_days
    AND code LIKE 'company_banner_%' LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'No exact-duration package exists for this placement'; END IF;
  v_price := v_package.price_mad;
  IF p_fixed_total IS DISTINCT FROM v_price THEN RAISE EXCEPTION 'Client amount does not match the server price'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.banner_slots
    WHERE page = p_page AND slot = p_slot AND is_active = true
      AND sales_enabled = true AND verified_at IS NOT NULL
  ) THEN RAISE EXCEPTION 'Placement is not available for sale'; END IF;

  IF p_target_url !~ '^https://[^[:space:]]+$'
     OR p_banner_desktop_url !~ '^https://[^[:space:]]+$'
     OR p_banner_mobile_url !~ '^https://[^[:space:]]+$' THEN
    RAISE EXCEPTION 'All campaign URLs must use HTTPS';
  END IF;

  IF p_payment_proof_path !~ (
    '^' || v_user::text || '/' || p_campaign_id::text || '/proof[.](jpg|jpeg|png|webp|pdf)$'
  ) THEN RAISE EXCEPTION 'Invalid payment proof storage path'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'commercial-ad-payment-proofs'
      AND o.name = p_payment_proof_path AND o.owner_id = v_user::text
  ) THEN RAISE EXCEPTION 'Payment proof must be uploaded before campaign submission'; END IF;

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
    p_campaign_id,v_user,trim(p_title),nullif(trim(coalesce(p_description,'')),''),p_target_url,
    p_banner_desktop_url,p_banner_mobile_url,p_slot,v_days,p_start_date,p_end_date,
    'pending_review','bank_transfer',p_payment_proof_path,'uploaded',
    v_package.id,v_price,'MAD'
  );

  INSERT INTO public.ad_bookings(
    id,campaign_id,page,slot,start_date,end_date,status,price_amount_mad,price_currency
  ) VALUES (p_booking_id,p_campaign_id,p_page,p_slot,p_start_date,p_end_date,'pending',v_price,'MAD');

  INSERT INTO public.ad_payment_submissions(
    campaign_id,advertiser_id,amount_mad,payment_method,proof_path,status
  ) VALUES (p_campaign_id,v_user,v_price,'bank_transfer',p_payment_proof_path,'pending');

  RETURN p_campaign_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_commercial_ad_booking(uuid,uuid,text,text,text,text,text,text,text,date,date,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_commercial_ad_booking(uuid,uuid,text,text,text,text,text,text,text,date,date,numeric,text) TO authenticated;
