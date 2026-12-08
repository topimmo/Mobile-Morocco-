-- Paid campaign delivery uses a narrow materialized allow-list table.
-- Public API roles never read advertiser campaign/booking rows or execute public SECURITY DEFINER RPCs.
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

-- A deliberately narrow public delivery projection: no advertiser ID, payment proof,
-- internal notes, payment method, counters, or raw booking metadata.
CREATE TABLE IF NOT EXISTS public.paid_banner_delivery (
  booking_id uuid PRIMARY KEY,
  campaign_id uuid NOT NULL,
  page text NOT NULL,
  slot text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  title text NOT NULL,
  target_url text NOT NULL,
  banner_desktop_url text,
  banner_mobile_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.paid_banner_delivery ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS paid_banner_delivery_public_read ON public.paid_banner_delivery;
CREATE POLICY paid_banner_delivery_public_read
  ON public.paid_banner_delivery
  FOR SELECT
  TO anon, authenticated
  USING (
    start_date <= timezone('Africa/Casablanca', now())::date
    AND end_date >= timezone('Africa/Casablanca', now())::date
  );

REVOKE ALL ON TABLE public.paid_banner_delivery FROM PUBLIC;
REVOKE ALL ON TABLE public.paid_banner_delivery FROM anon, authenticated;
GRANT SELECT ON TABLE public.paid_banner_delivery TO anon, authenticated;

-- Remove the old broad public read/insert policies and all anonymous base-table access.
DROP POLICY IF EXISTS ad_campaigns_public_read ON public.ad_campaigns;
DROP POLICY IF EXISTS ad_bookings_public_read ON public.ad_bookings;
DROP POLICY IF EXISTS ad_events_track ON public.ad_events;

REVOKE ALL ON TABLE public.ad_campaigns FROM anon;
REVOKE ALL ON TABLE public.ad_bookings FROM anon;
REVOKE ALL ON TABLE public.banner_slots FROM anon;
REVOKE ALL ON TABLE public.ad_events FROM anon;

GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot
) ON public.ad_events TO anon, authenticated;

-- Private trigger worker; it is not an API RPC and cannot be invoked by client roles.
CREATE OR REPLACE FUNCTION private.sync_paid_banner_delivery(p_booking_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
BEGIN
  DELETE FROM public.paid_banner_delivery
  WHERE booking_id = p_booking_id;

  INSERT INTO public.paid_banner_delivery (
    booking_id, campaign_id, page, slot, start_date, end_date,
    title, target_url, banner_desktop_url, banner_mobile_url, updated_at
  )
  SELECT
    b.id, c.id, b.page, b.slot, b.start_date, b.end_date,
    c.title, c.target_url, c.banner_desktop_url, c.banner_mobile_url, now()
  FROM public.ad_bookings AS b
  JOIN public.ad_campaigns AS c ON c.id = b.campaign_id
  JOIN public.banner_slots AS s
    ON s.page = b.page AND s.slot = b.slot AND s.is_active = true
  WHERE b.id = p_booking_id
    AND b.status = 'confirmed'
    AND c.status IN ('approved', 'active')
    AND c.payment_status = 'verified'
    AND b.start_date <= timezone('Africa/Casablanca', now())::date
    AND b.end_date >= timezone('Africa/Casablanca', now())::date
    AND c.start_date <= timezone('Africa/Casablanca', now())::date
    AND c.end_date >= timezone('Africa/Casablanca', now())::date;
END;
$function$;

REVOKE ALL ON FUNCTION private.sync_paid_banner_delivery(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.sync_paid_banner_booking_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.paid_banner_delivery WHERE booking_id = OLD.id;
    RETURN OLD;
  END IF;

  PERFORM private.sync_paid_banner_delivery(NEW.id);
  IF TG_OP = 'UPDATE' AND OLD.id IS DISTINCT FROM NEW.id THEN
    DELETE FROM public.paid_banner_delivery WHERE booking_id = OLD.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.sync_paid_banner_campaign_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_booking_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.paid_banner_delivery WHERE campaign_id = OLD.id;
    RETURN OLD;
  END IF;

  FOR v_booking_id IN
    SELECT id FROM public.ad_bookings WHERE campaign_id = NEW.id
  LOOP
    PERFORM private.sync_paid_banner_delivery(v_booking_id);
  END LOOP;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.sync_paid_banner_slot_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_booking_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    FOR v_booking_id IN
      SELECT id FROM public.ad_bookings WHERE page = OLD.page AND slot = OLD.slot
    LOOP
      DELETE FROM public.paid_banner_delivery WHERE booking_id = v_booking_id;
    END LOOP;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    FOR v_booking_id IN
      SELECT id FROM public.ad_bookings
      WHERE (page = NEW.page AND slot = NEW.slot)
         OR (page = OLD.page AND slot = OLD.slot)
    LOOP
      PERFORM private.sync_paid_banner_delivery(v_booking_id);
    END LOOP;
  ELSE
    FOR v_booking_id IN
      SELECT id FROM public.ad_bookings
      WHERE page = NEW.page AND slot = NEW.slot
    LOOP
      PERFORM private.sync_paid_banner_delivery(v_booking_id);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.sync_paid_banner_booking_trigger() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.sync_paid_banner_campaign_trigger() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.sync_paid_banner_slot_trigger() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_paid_banner_booking ON public.ad_bookings;
CREATE TRIGGER sync_paid_banner_booking
AFTER INSERT OR UPDATE OR DELETE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.sync_paid_banner_booking_trigger();

DROP TRIGGER IF EXISTS sync_paid_banner_campaign ON public.ad_campaigns;
CREATE TRIGGER sync_paid_banner_campaign
AFTER INSERT OR UPDATE OR DELETE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.sync_paid_banner_campaign_trigger();

DROP TRIGGER IF EXISTS sync_paid_banner_slot ON public.banner_slots;
CREATE TRIGGER sync_paid_banner_slot
AFTER INSERT OR UPDATE OR DELETE ON public.banner_slots
FOR EACH ROW EXECUTE FUNCTION private.sync_paid_banner_slot_trigger();

CREATE POLICY ad_events_track
  ON public.ad_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    event_key IS NOT NULL
    AND event_type IN ('impression', 'click')
    AND EXISTS (
      SELECT 1 FROM public.paid_banner_delivery AS d
      WHERE d.booking_id = ad_events.booking_id
        AND d.campaign_id = ad_events.campaign_id
        AND d.page = ad_events.page
        AND d.slot = ad_events.slot
    )
  );

-- Backfill only eligible bookings; currently no paid booking data exists, but this is
-- safe for existing deployments and supports a future non-empty inventory.
DO $backfill$
DECLARE
  v_booking_id uuid;
BEGIN
  FOR v_booking_id IN SELECT id FROM public.ad_bookings
  LOOP
    PERFORM private.sync_paid_banner_delivery(v_booking_id);
  END LOOP;
END;
$backfill$;

COMMIT;
