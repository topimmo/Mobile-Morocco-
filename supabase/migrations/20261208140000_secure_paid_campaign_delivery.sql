-- Safe paid-banner delivery using column grants + RLS (no public SECURITY DEFINER RPCs).
-- Additive and safe for the current empty paid-campaign inventory.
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

-- Remove broad anonymous table privileges. Authenticated owner/admin access is preserved.
REVOKE ALL ON TABLE public.ad_campaigns FROM anon;
REVOKE ALL ON TABLE public.ad_bookings FROM anon;
REVOKE ALL ON TABLE public.banner_slots FROM anon;
REVOKE ALL ON TABLE public.ad_events FROM anon;

-- Public campaign delivery can read only the creative fields required by the UI.
GRANT SELECT (
  id, title, target_url, banner_desktop_url, banner_mobile_url,
  slot, start_date, end_date, status, payment_status
) ON public.ad_campaigns TO anon;

GRANT SELECT (
  id, campaign_id, page, slot, start_date, end_date, status
) ON public.ad_bookings TO anon;

GRANT SELECT (page, slot, is_active)
  ON public.banner_slots TO anon;

-- Public event tracking can insert only validated telemetry fields.
GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot
) ON public.ad_events TO anon, authenticated;

DROP POLICY IF EXISTS ad_campaigns_public_read ON public.ad_campaigns;
CREATE POLICY ad_campaigns_public_read
ON public.ad_campaigns
FOR SELECT
TO anon, authenticated
USING (
  status IN ('approved', 'active')
  AND payment_status = 'verified'
  AND start_date <= timezone('Africa/Casablanca', now())::date
  AND end_date >= timezone('Africa/Casablanca', now())::date
);

DROP POLICY IF EXISTS ad_bookings_public_read ON public.ad_bookings;
CREATE POLICY ad_bookings_public_read
ON public.ad_bookings
FOR SELECT
TO anon
USING (
  status = 'confirmed'
  AND start_date <= timezone('Africa/Casablanca', now())::date
  AND end_date >= timezone('Africa/Casablanca', now())::date
  AND EXISTS (
    SELECT 1
    FROM public.ad_campaigns AS c
    WHERE c.id = ad_bookings.campaign_id
      AND c.status IN ('approved', 'active')
      AND c.payment_status = 'verified'
      AND c.start_date <= timezone('Africa/Casablanca', now())::date
      AND c.end_date >= timezone('Africa/Casablanca', now())::date
  )
  AND EXISTS (
    SELECT 1
    FROM public.banner_slots AS s
    WHERE s.page = ad_bookings.page
      AND s.slot = ad_bookings.slot
      AND s.is_active = true
  )
);

DROP POLICY IF EXISTS ad_events_track ON public.ad_events;
CREATE POLICY ad_events_track
ON public.ad_events
FOR INSERT
TO anon, authenticated
WITH CHECK (
  event_key IS NOT NULL
  AND event_type IN ('impression', 'click')
  AND EXISTS (
    SELECT 1
    FROM public.ad_bookings AS b
    JOIN public.ad_campaigns AS c ON c.id = b.campaign_id
    JOIN public.banner_slots AS s
      ON s.page = b.page AND s.slot = b.slot AND s.is_active = true
    WHERE b.id = ad_events.booking_id
      AND b.campaign_id = ad_events.campaign_id
      AND b.page = ad_events.page
      AND b.slot = ad_events.slot
      AND b.status = 'confirmed'
      AND b.start_date <= timezone('Africa/Casablanca', now())::date
      AND b.end_date >= timezone('Africa/Casablanca', now())::date
      AND c.status IN ('approved', 'active')
      AND c.payment_status = 'verified'
      AND c.start_date <= timezone('Africa/Casablanca', now())::date
      AND c.end_date >= timezone('Africa/Casablanca', now())::date
    )
);

COMMIT;
