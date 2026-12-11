-- Prevent overlapping reservations under concurrent requests and make admin review atomic.
-- Commercial pricing, campaign/payment tables and storage policies are provisioned by
-- the earlier commercial-ad migrations. This migration records the production hardening.

CREATE OR REPLACE FUNCTION public.guard_commercial_ad_booking_overlap()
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
      SELECT 1
      FROM public.ad_bookings b
      WHERE b.page = NEW.page
        AND b.slot = NEW.slot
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
FOR EACH ROW
EXECUTE FUNCTION public.guard_commercial_ad_booking_overlap();

REVOKE ALL ON FUNCTION public.guard_commercial_ad_booking_overlap() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_commercial_ad_campaign(
  p_campaign_id uuid,
  p_action text,
  p_admin_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_campaign public.ad_campaigns%ROWTYPE;
  v_payment public.ad_payment_submissions%ROWTYPE;
  v_booking public.ad_bookings%ROWTYPE;
BEGIN
  IF v_admin IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  SELECT * INTO v_campaign FROM public.ad_campaigns WHERE id = p_campaign_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Campaign not found'; END IF;

  SELECT * INTO v_payment
  FROM public.ad_payment_submissions
  WHERE campaign_id = p_campaign_id
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment submission not found'; END IF;

  IF p_action = 'verify' THEN
    IF v_payment.status <> 'pending' THEN RAISE EXCEPTION 'Payment submission is not pending'; END IF;
    UPDATE public.ad_payment_submissions
      SET status='verified', reviewed_by=v_admin, reviewed_at=pg_catalog.now(),
          admin_note=NULLIF(pg_catalog.btrim(COALESCE(p_admin_note,'')),'')
      WHERE id=v_payment.id;
    UPDATE public.ad_campaigns SET payment_status='verified' WHERE id=p_campaign_id;

  ELSIF p_action = 'publish' THEN
    IF v_campaign.status <> 'pending_review' OR v_campaign.payment_status <> 'verified' OR v_payment.status <> 'verified' THEN
      RAISE EXCEPTION 'Campaign and payment must be approved before publication';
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
    SELECT * INTO v_booking FROM public.ad_bookings WHERE campaign_id=p_campaign_id
      ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
    IF NOT FOUND OR v_booking.status <> 'pending' THEN RAISE EXCEPTION 'Pending booking not found'; END IF;
    UPDATE public.ad_bookings SET status='confirmed' WHERE id=v_booking.id;
    UPDATE public.ad_campaigns SET status='active' WHERE id=p_campaign_id;

  ELSIF p_action = 'reject' THEN
    IF v_campaign.status = 'active' THEN RAISE EXCEPTION 'An active campaign cannot be rejected'; END IF;
    UPDATE public.ad_payment_submissions
      SET status='rejected', reviewed_by=v_admin, reviewed_at=pg_catalog.now(),
          admin_note=NULLIF(pg_catalog.btrim(COALESCE(p_admin_note,'')),'')
      WHERE id=v_payment.id;
    UPDATE public.ad_bookings SET status='cancelled' WHERE campaign_id=p_campaign_id AND status='pending';
    UPDATE public.ad_campaigns SET status='rejected', payment_status='rejected' WHERE id=p_campaign_id;
  ELSE
    RAISE EXCEPTION 'Unsupported review action';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_commercial_ad_campaign(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_commercial_ad_campaign(uuid,text,text) TO authenticated;
