-- Secure the public delivery path for paid sponsored campaigns.
-- This migration is additive: it does not delete or rewrite existing campaign data.
BEGIN;

ALTER TABLE public.ad_events
  ADD COLUMN IF NOT EXISTS event_key uuid;

CREATE UNIQUE INDEX IF NOT EXISTS ad_events_event_key_uidx
  ON public.ad_events (event_key)
  WHERE event_key IS NOT NULL;

DO $inventory_guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.banner_slots
    GROUP BY page, slot
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate banner_slots page/slot inventory keys must be resolved before this migration';
  END IF;
END;
$inventory_guard$;

CREATE UNIQUE INDEX IF NOT EXISTS banner_slots_page_slot_uidx
  ON public.banner_slots (page, slot);

ALTER TABLE public.ad_campaigns
  DROP CONSTRAINT IF EXISTS ad_campaigns_slot_check;
ALTER TABLE public.ad_campaigns
  ADD CONSTRAINT ad_campaigns_slot_check
  CHECK (slot IN ('top', 'middle', 'bottom', 'sidebar'));

ALTER TABLE public.ad_bookings
  DROP CONSTRAINT IF EXISTS ad_bookings_slot_check;
ALTER TABLE public.ad_bookings
  ADD CONSTRAINT ad_bookings_slot_check
  CHECK (slot IN ('top', 'middle', 'bottom', 'sidebar'));

ALTER TABLE public.banner_slots
  DROP CONSTRAINT IF EXISTS banner_slots_slot_check;
ALTER TABLE public.banner_slots
  ADD CONSTRAINT banner_slots_slot_check
  CHECK (slot IN ('top', 'middle', 'bottom', 'sidebar'));

-- Raw campaign/booking rows can contain advertiser and booking metadata.
-- Public delivery now goes through narrow SECURITY DEFINER RPCs below.
DROP POLICY IF EXISTS ad_campaigns_public_read ON public.ad_campaigns;
DROP POLICY IF EXISTS ad_bookings_public_read ON public.ad_bookings;
DROP POLICY IF EXISTS ad_events_track ON public.ad_events;

REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_active_paid_banners(
  p_page text,
  p_slot text
)
RETURNS TABLE (
  booking_id uuid,
  campaign_id uuid,
  title text,
  target_url text,
  banner_desktop_url text,
  banner_mobile_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT
    b.id,
    c.id,
    c.title,
    c.target_url,
    c.banner_desktop_url,
    c.banner_mobile_url
  FROM public.ad_bookings AS b
  JOIN public.ad_campaigns AS c
    ON c.id = b.campaign_id
  JOIN public.banner_slots AS s
    ON s.page = b.page
   AND s.slot = b.slot
   AND s.is_active = true
  WHERE b.page = p_page
    AND b.slot = p_slot
    AND b.status = 'confirmed'
    AND c.status IN ('approved', 'active')
    AND c.payment_status = 'verified'
    AND b.start_date <= timezone('Africa/Casablanca', now())::date
    AND b.end_date >= timezone('Africa/Casablanca', now())::date
    AND c.start_date <= timezone('Africa/Casablanca', now())::date
    AND c.end_date >= timezone('Africa/Casablanca', now())::date
  ORDER BY b.created_at DESC;
$function$;

REVOKE ALL ON FUNCTION public.get_public_active_paid_banners(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_active_paid_banners(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_paid_ad_event(
  p_event_key uuid,
  p_campaign_id uuid,
  p_booking_id uuid,
  p_event_type text,
  p_page text,
  p_slot text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_inserted integer := 0;
BEGIN
  IF p_event_key IS NULL
     OR p_campaign_id IS NULL
     OR p_booking_id IS NULL
     OR p_page IS NULL
     OR p_slot IS NULL
     OR p_event_type IS NULL
     OR p_event_type NOT IN ('impression', 'click') THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.ad_bookings AS b
    JOIN public.ad_campaigns AS c
      ON c.id = b.campaign_id
    JOIN public.banner_slots AS s
      ON s.page = b.page
     AND s.slot = b.slot
     AND s.is_active = true
    WHERE b.id = p_booking_id
      AND b.campaign_id = p_campaign_id
      AND b.page = p_page
      AND b.slot = p_slot
      AND b.status = 'confirmed'
      AND c.status IN ('approved', 'active')
      AND c.payment_status = 'verified'
      AND b.start_date <= timezone('Africa/Casablanca', now())::date
      AND b.end_date >= timezone('Africa/Casablanca', now())::date
      AND c.start_date <= timezone('Africa/Casablanca', now())::date
      AND c.end_date >= timezone('Africa/Casablanca', now())::date
  ) THEN
    RETURN false;
  END IF;

  INSERT INTO public.ad_events (
    event_key,
    campaign_id,
    booking_id,
    event_type,
    page,
    slot
  )
  VALUES (
    p_event_key,
    p_campaign_id,
    p_booking_id,
    p_event_type,
    p_page,
    p_slot
  )
  ON CONFLICT (event_key) WHERE event_key IS NOT NULL DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_paid_ad_event(uuid, uuid, uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_paid_ad_event(uuid, uuid, uuid, text, text, text) TO anon, authenticated;

COMMIT;
