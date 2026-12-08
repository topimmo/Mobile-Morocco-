-- Paid campaign delivery uses a narrow materialized allow-list table.
-- Public API roles never read advertiser campaign/booking rows or execute public SECURITY DEFINER RPCs.
BEGIN;

ALTER TABLE public.ad_events
  ADD COLUMN IF NOT EXISTS event_key text,
  ADD COLUMN IF NOT EXISTS validated_at timestamptz,
  ADD COLUMN IF NOT EXISTS event_source text,
  ADD COLUMN IF NOT EXISTS risk_class text;

-- A full unique index is compatible with PostgREST ON CONFLICT (event_key);
-- multiple historical NULL values remain allowed by PostgreSQL.
CREATE UNIQUE INDEX IF NOT EXISTS ad_events_event_key_uidx
  ON public.ad_events (event_key);

DO $event_checks$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ad_events_event_key_format_check'
      AND conrelid = 'public.ad_events'::regclass
  ) THEN
    ALTER TABLE public.ad_events
      ADD CONSTRAINT ad_events_event_key_format_check
      CHECK (event_key IS NULL OR event_key ~ '^[0-9a-f]{64}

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
REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot,
  validated_at, event_source, risk_class
) ON public.ad_events TO service_role;

-- Private trigger worker; it is not an API RPC and cannot be invoked by client roles.
CREATE OR REPLACE FUNCTION private.sync_paid_banner_delivery(p_booking_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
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
    AND c.payment_method = 'manual'
    AND c.payment_proof_url IS NOT NULL
    AND c.approved_by IS NOT NULL
    AND c.approved_at IS NOT NULL
    AND c.payment_verified_by IS NOT NULL
    AND c.payment_verified_at IS NOT NULL
    AND b.slot = c.slot
    AND b.start_date = c.start_date
    AND b.end_date = c.end_date;
END;
$function$;

REVOKE ALL ON FUNCTION private.sync_paid_banner_delivery(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.sync_paid_banner_booking_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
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
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_booking_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.paid_banner_delivery WHERE campaign_id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.ad_bookings
    SET status = 'cancelled', hold_expires_at = NULL
    WHERE campaign_id = NEW.id AND status <> 'cancelled';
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
SET search_path = pg_catalog, public, private, pg_temp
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

-- Event writes are service-role only through commercial-ad-events Edge Function.


-- Extend the existing guard so advertisers cannot set prices, counters, approvals or payment verification.
CREATE OR REPLACE FUNCTION private.enforce_campaign_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF coalesce(auth.jwt()->>'role', '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT private.consume_public_write_limit('paid_campaign_create', NEW.advertiser_id, 5, 3600) THEN
      RAISE EXCEPTION 'Too many campaign drafts. Please try again later.';
    END IF;
    NEW.status := 'draft';
    NEW.payment_status := 'pending';
    NEW.payment_method := 'manual';
    NEW.payment_proof_url := NULL;
    NEW.total_impressions := 0;
    NEW.total_clicks := 0;
    NEW.approved_by := NULL;
    NEW.approved_at := NULL;
    NEW.payment_verified_by := NULL;
    NEW.payment_verified_at := NULL;
    NEW.submitted_at := NULL;
    NEW.rejection_reason := NULL;
  ELSE
    IF NEW.status NOT IN ('draft', 'submitted', 'pending_review') THEN
      NEW.status := OLD.status;
    END IF;
    IF NEW.payment_status NOT IN ('pending', 'uploaded') THEN
      NEW.payment_status := OLD.payment_status;
    END IF;
    NEW.payment_method := 'manual';
    NEW.total_impressions := OLD.total_impressions;
    NEW.total_clicks := OLD.total_clicks;
    NEW.approved_by := OLD.approved_by;
    NEW.approved_at := OLD.approved_at;
    NEW.payment_verified_by := OLD.payment_verified_by;
    NEW.payment_verified_at := OLD.payment_verified_at;
    NEW.submitted_at := OLD.submitted_at;
    NEW.rejection_reason := OLD.rejection_reason;

    IF NEW.status IN ('submitted', 'pending_review')
       AND OLD.status IS DISTINCT FROM NEW.status
       AND NOT EXISTS (SELECT 1 FROM public.ad_bookings b WHERE b.campaign_id = NEW.id) THEN
      RAISE EXCEPTION 'A booking is required before submitting a campaign';
    END IF;

    IF NEW.payment_proof_url IS DISTINCT FROM OLD.payment_proof_url
       AND NEW.payment_proof_url IS NOT NULL
       AND NEW.payment_proof_url !~ ('^' || auth.uid()::text || '/' || NEW.id::text || '/') THEN
      RAISE EXCEPTION 'Payment evidence must be stored in your private campaign folder';
    END IF;

    IF NEW.payment_status = 'uploaded'
       AND (NEW.payment_proof_url IS NULL
         OR NEW.payment_proof_url !~ ('^' || auth.uid()::text || '/' || NEW.id::text || '/')) THEN
      RAISE EXCEPTION 'Upload payment evidence to your private campaign folder first';
    END IF;

    IF OLD.status IN ('approved', 'active') THEN
      NEW.title := OLD.title;
      NEW.description := OLD.description;
      NEW.target_url := OLD.target_url;
      NEW.banner_desktop_url := OLD.banner_desktop_url;
      NEW.banner_mobile_url := OLD.banner_mobile_url;
      NEW.slot := OLD.slot;
      NEW.start_date := OLD.start_date;
      NEW.end_date := OLD.end_date;
      NEW.duration_days := OLD.duration_days;
    END IF;
  END IF;

  IF NEW.target_url !~* '^https?://' THEN
    RAISE EXCEPTION 'Campaign destination must use HTTP or HTTPS';
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.enforce_campaign_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_campaign_status ON public.ad_campaigns;
CREATE TRIGGER enforce_campaign_status
BEFORE INSERT OR UPDATE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.enforce_campaign_status();

DROP FUNCTION IF EXISTS public.enforce_campaign_status();

CREATE OR REPLACE FUNCTION private.enforce_moderation_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF coalesce(auth.jwt()->>'role', '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
  ELSE
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.enforce_moderation_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_moderation_status ON public.ad_bookings;
CREATE TRIGGER enforce_moderation_status
BEFORE INSERT OR UPDATE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.enforce_moderation_status();

DROP FUNCTION IF EXISTS public.enforce_moderation_status();

-- Commercial inventory and fixed-price reservation metadata.
ALTER TABLE public.banner_slots
  ADD COLUMN IF NOT EXISTS sales_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_exclusive boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS capacity integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS price_per_day numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'MAD',
  ADD COLUMN IF NOT EXISTS min_duration_days integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS max_duration_days integer NOT NULL DEFAULT 90;

ALTER TABLE public.banner_slots
  DROP CONSTRAINT IF EXISTS banner_slots_capacity_check,
  ADD CONSTRAINT banner_slots_capacity_check CHECK (capacity >= 1),
  DROP CONSTRAINT IF EXISTS banner_slots_price_per_day_check,
  ADD CONSTRAINT banner_slots_price_per_day_check CHECK (price_per_day >= 0),
  DROP CONSTRAINT IF EXISTS banner_slots_duration_range_check,
  ADD CONSTRAINT banner_slots_duration_range_check
    CHECK (min_duration_days >= 1 AND max_duration_days >= min_duration_days);

ALTER TABLE public.ad_campaigns
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_by uuid,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

ALTER TABLE public.ad_bookings
  ADD COLUMN IF NOT EXISTS price_snapshot numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'MAD',
  ADD COLUMN IF NOT EXISTS hold_expires_at timestamptz;

-- Seed only placements already rendered by the current site wrappers.
-- Sales remain disabled until an administrator configures the price and enables each placement.
INSERT INTO public.banner_slots (page, slot, desktop_sizes, mobile_sizes, is_active, sales_enabled)
VALUES
  ('home', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('category', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('item_details', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('listings', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('home', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('category', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('item_details', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('listings', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('home', 'bottom', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('category', 'bottom', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('listings', 'bottom', ARRAY['728x90'], ARRAY['320x100'], true, false)
ON CONFLICT (page, slot) DO NOTHING;


CREATE UNIQUE INDEX IF NOT EXISTS ad_bookings_campaign_uidx
  ON public.ad_bookings (campaign_id);

-- Inventory is visible to signed-in advertisers only when it is active and for sale.
DROP POLICY IF EXISTS banner_slots_public_read ON public.banner_slots;
CREATE POLICY banner_slots_advertiser_read
  ON public.banner_slots
  FOR SELECT
  TO authenticated
  USING (is_active = true AND sales_enabled = true);

-- Advertisers can edit their own draft/submitted campaign fields, but status/payment
-- triggers continue to prevent them from approving or verifying payment.
DROP POLICY IF EXISTS ad_campaigns_owner_update ON public.ad_campaigns;
CREATE POLICY ad_campaigns_owner_update
  ON public.ad_campaigns
  FOR UPDATE
  TO authenticated
  USING (
    advertiser_id = (SELECT auth.uid())
    AND (
      status IN ('draft', 'submitted', 'pending_review')
      OR (status IN ('approved', 'active') AND payment_status IN ('rejected', 'uploaded'))
    )
  )
  WITH CHECK (
    advertiser_id = (SELECT auth.uid())
    AND (
      status IN ('draft', 'submitted', 'pending_review')
      OR (status IN ('approved', 'active') AND payment_status IN ('rejected', 'uploaded'))
    )
  );

DROP POLICY IF EXISTS ad_bookings_owner_insert ON public.ad_bookings;
CREATE POLICY ad_bookings_owner_insert
  ON public.ad_bookings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.ad_campaigns AS c
      WHERE c.id = ad_bookings.campaign_id
        AND c.advertiser_id = (SELECT auth.uid())
        AND c.status = 'draft'
    )
  );

CREATE TABLE IF NOT EXISTS public.ad_campaign_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid,
  booking_id uuid,
  actor_id uuid,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ad_campaign_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ad_campaign_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ad_campaign_audit TO authenticated;
DROP POLICY IF EXISTS ad_campaign_audit_admin_or_owner_read ON public.ad_campaign_audit;
CREATE POLICY ad_campaign_audit_admin_or_owner_read
  ON public.ad_campaign_audit
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.ad_campaigns AS c
      WHERE c.id = ad_campaign_audit.campaign_id
        AND c.advertiser_id = (SELECT auth.uid())
    )
  );

CREATE TABLE IF NOT EXISTS public.ad_campaign_creatives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  title text NOT NULL,
  target_url text NOT NULL,
  banner_desktop_url text,
  banner_mobile_url text,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ad_campaign_creatives ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ad_campaign_creatives FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ad_campaign_creatives TO authenticated;
DROP POLICY IF EXISTS ad_campaign_creatives_admin_or_owner_read ON public.ad_campaign_creatives;
CREATE POLICY ad_campaign_creatives_admin_or_owner_read
  ON public.ad_campaign_creatives
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.ad_campaigns AS c
      WHERE c.id = ad_campaign_creatives.campaign_id
        AND c.advertiser_id = (SELECT auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION private.validate_paid_booking_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_campaign public.ad_campaigns%ROWTYPE;
  v_slot public.banner_slots%ROWTYPE;
  v_duration integer;
  v_overlaps integer;
BEGIN
  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_campaign
  FROM public.ad_campaigns
  WHERE id = NEW.campaign_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign does not exist';
  END IF;

  IF coalesce(auth.uid(), v_campaign.advertiser_id) <> v_campaign.advertiser_id
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Campaign owner mismatch';
  END IF;

  IF v_campaign.slot <> NEW.slot
     OR v_campaign.start_date <> NEW.start_date
     OR v_campaign.end_date <> NEW.end_date THEN
    RAISE EXCEPTION 'Booking placement and dates must match the campaign';
  END IF;

  SELECT * INTO v_slot
  FROM public.banner_slots
  WHERE page = NEW.page AND slot = NEW.slot
  FOR UPDATE;

  IF NOT FOUND OR NOT v_slot.is_active OR NOT v_slot.sales_enabled THEN
    RAISE EXCEPTION 'This advertising placement is not available for sale';
  END IF;

  IF NEW.end_date < NEW.start_date
     OR NEW.start_date < timezone('Africa/Casablanca', now())::date THEN
    RAISE EXCEPTION 'Booking dates must be valid and cannot start in the past';
  END IF;

  v_duration := NEW.end_date - NEW.start_date + 1;
  IF v_duration <> v_campaign.duration_days THEN
    RAISE EXCEPTION 'Booking duration must match the campaign duration';
  END IF;

  IF NOT v_slot.sales_enabled OR v_slot.price_per_day <= 0 THEN
    RAISE EXCEPTION 'This placement has no active commercial price';
  END IF;

  IF v_duration < v_slot.min_duration_days
     OR v_duration > v_slot.max_duration_days THEN
    RAISE EXCEPTION 'Booking duration is outside the permitted range';
  END IF;

  IF NEW.status = 'pending' AND NOT public.is_admin() THEN
    IF (
      SELECT count(*)
      FROM public.ad_bookings AS pending_booking
      JOIN public.ad_campaigns AS pending_campaign
        ON pending_campaign.id = pending_booking.campaign_id
      WHERE pending_campaign.advertiser_id = v_campaign.advertiser_id
        AND pending_booking.status = 'pending'
        AND pending_booking.hold_expires_at > now()
        AND pending_booking.id IS DISTINCT FROM NEW.id
    ) >= 3 THEN
      RAISE EXCEPTION 'You already have three active unpaid booking holds';
    END IF;
  END IF;

  -- Serialize reservations per placement to prevent concurrent overbooking.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.page || ':' || NEW.slot, 0));

  SELECT count(*) INTO v_overlaps
  FROM public.ad_bookings AS b
  WHERE b.page = NEW.page
    AND b.slot = NEW.slot
    AND b.id IS DISTINCT FROM NEW.id
    AND b.start_date <= NEW.end_date
    AND b.end_date >= NEW.start_date
    AND (
      b.status = 'confirmed'
      OR (b.status = 'pending' AND b.hold_expires_at > now())
    );

  IF v_slot.is_exclusive AND v_overlaps > 0 THEN
    RAISE EXCEPTION 'This exclusive placement is already reserved for the selected dates';
  ELSIF NOT v_slot.is_exclusive AND v_overlaps >= v_slot.capacity THEN
    RAISE EXCEPTION 'The selected placement has reached its booking capacity';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.price_snapshot := v_slot.price_per_day * v_duration;
    NEW.currency := v_slot.currency;
  ELSIF NEW.start_date IS DISTINCT FROM OLD.start_date
     OR NEW.end_date IS DISTINCT FROM OLD.end_date
     OR NEW.page IS DISTINCT FROM OLD.page
     OR NEW.slot IS DISTINCT FROM OLD.slot THEN
    NEW.price_snapshot := v_slot.price_per_day * v_duration;
    NEW.currency := v_slot.currency;
  END IF;

  IF NEW.status = 'pending' THEN
    IF TG_OP = 'INSERT' OR NEW.hold_expires_at IS NULL OR NEW.hold_expires_at <= now() THEN
      NEW.hold_expires_at := now() + interval '24 hours';
    END IF;
  ELSE
    NEW.hold_expires_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validate_paid_booking_inventory() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS validate_paid_booking_inventory ON public.ad_bookings;
CREATE TRIGGER validate_paid_booking_inventory
BEFORE INSERT OR UPDATE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.validate_paid_booking_inventory();

CREATE OR REPLACE FUNCTION private.audit_paid_campaign_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_campaign_id uuid;
  v_actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_campaign_id := OLD.id;
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'campaign_deleted', jsonb_build_object('title', OLD.title));
    RETURN OLD;
  END IF;

  v_campaign_id := NEW.id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'campaign_created', jsonb_build_object('status', NEW.status));
    INSERT INTO public.ad_campaign_creatives(campaign_id, title, target_url, banner_desktop_url, banner_mobile_url, changed_by)
    VALUES (NEW.id, NEW.title, NEW.target_url, NEW.banner_desktop_url, NEW.banner_mobile_url, v_actor);
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'status_changed', jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;

  IF OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'payment_status_changed', jsonb_build_object('from', OLD.payment_status, 'to', NEW.payment_status));
  END IF;

  IF OLD.title IS DISTINCT FROM NEW.title
     OR OLD.target_url IS DISTINCT FROM NEW.target_url
     OR OLD.banner_desktop_url IS DISTINCT FROM NEW.banner_desktop_url
     OR OLD.banner_mobile_url IS DISTINCT FROM NEW.banner_mobile_url THEN
    INSERT INTO public.ad_campaign_creatives(campaign_id, title, target_url, banner_desktop_url, banner_mobile_url, changed_by)
    VALUES (NEW.id, NEW.title, NEW.target_url, NEW.banner_desktop_url, NEW.banner_mobile_url, v_actor);
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'creative_updated', jsonb_build_object('creative_version_created', true));
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.audit_paid_campaign_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_paid_campaign_changes ON public.ad_campaigns;
CREATE TRIGGER audit_paid_campaign_changes
AFTER INSERT OR UPDATE OR DELETE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.audit_paid_campaign_changes();

CREATE OR REPLACE FUNCTION private.audit_paid_booking_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_booking public.ad_bookings%ROWTYPE;
  v_action text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_booking := OLD;
    v_action := 'booking_deleted';
  ELSIF TG_OP = 'INSERT' THEN
    v_booking := NEW;
    v_action := 'booking_created';
  ELSE
    v_booking := NEW;
    v_action := 'booking_updated';
  END IF;

  INSERT INTO public.ad_campaign_audit(campaign_id, booking_id, actor_id, action, details)
  VALUES (
    v_booking.campaign_id,
    v_booking.id,
    auth.uid(),
    v_action,
    jsonb_build_object(
      'page', v_booking.page,
      'slot', v_booking.slot,
      'start_date', v_booking.start_date,
      'end_date', v_booking.end_date,
      'status', v_booking.status,
      'price_snapshot', v_booking.price_snapshot,
      'currency', v_booking.currency
    )
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.audit_paid_booking_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_paid_booking_changes ON public.ad_bookings;
CREATE TRIGGER audit_paid_booking_changes
AFTER INSERT OR UPDATE OR DELETE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.audit_paid_booking_changes();

CREATE OR REPLACE FUNCTION private.audit_paid_inventory_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    OLD.sales_enabled IS DISTINCT FROM NEW.sales_enabled
    OR OLD.is_exclusive IS DISTINCT FROM NEW.is_exclusive
    OR OLD.capacity IS DISTINCT FROM NEW.capacity
    OR OLD.price_per_day IS DISTINCT FROM NEW.price_per_day
    OR OLD.currency IS DISTINCT FROM NEW.currency
    OR OLD.min_duration_days IS DISTINCT FROM NEW.min_duration_days
    OR OLD.max_duration_days IS DISTINCT FROM NEW.max_duration_days
    OR OLD.is_active IS DISTINCT FROM NEW.is_active
  ) THEN
    INSERT INTO public.ad_campaign_audit(actor_id, action, details)
    VALUES (
      auth.uid(),
      'inventory_updated',
      jsonb_build_object(
        'page', NEW.page,
        'slot', NEW.slot,
        'old_price_per_day', OLD.price_per_day,
        'new_price_per_day', NEW.price_per_day,
        'old_exclusive', OLD.is_exclusive,
        'new_exclusive', NEW.is_exclusive,
        'old_capacity', OLD.capacity,
        'new_capacity', NEW.capacity,
        'old_sales_enabled', OLD.sales_enabled,
        'new_sales_enabled', NEW.sales_enabled
      )
    );
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.audit_paid_inventory_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_paid_inventory_changes ON public.banner_slots;
CREATE TRIGGER audit_paid_inventory_changes
AFTER UPDATE ON public.banner_slots
FOR EACH ROW EXECUTE FUNCTION private.audit_paid_inventory_changes();

CREATE OR REPLACE FUNCTION private.set_paid_campaign_review_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF public.is_admin() THEN
    IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM NEW.status THEN
      IF NOT EXISTS (SELECT 1 FROM public.ad_bookings b WHERE b.campaign_id = NEW.id AND b.status = 'confirmed') THEN
        RAISE EXCEPTION 'A confirmed booking is required before campaign approval';
      END IF;
      NEW.approved_by := auth.uid();
      NEW.approved_at := now();
      NEW.rejection_reason := NULL;
    END IF;
    IF NEW.payment_status = 'verified' AND OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
      IF NEW.payment_proof_url IS NULL THEN
        RAISE EXCEPTION 'Payment evidence is required before verification';
      END IF;
      NEW.payment_verified_by := auth.uid();
      NEW.payment_verified_at := now();
    END IF;
    IF NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM NEW.status THEN
      NEW.approved_by := auth.uid();
      NEW.approved_at := now();
    END IF;
  END IF;
  IF NEW.status = 'submitted' AND OLD.status IS DISTINCT FROM NEW.status THEN
    NEW.submitted_at := now();
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.set_paid_campaign_review_metadata() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS set_paid_campaign_review_metadata ON public.ad_campaigns;
CREATE TRIGGER set_paid_campaign_review_metadata
BEFORE UPDATE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.set_paid_campaign_review_metadata();


-- Public creative assets are separate from private payment evidence.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ad-creatives',
  'ad-creatives',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS ad_creatives_public_read ON storage.objects;
CREATE POLICY ad_creatives_public_read
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'ad-creatives');

DROP POLICY IF EXISTS ad_creatives_owner_upload ON storage.objects;
CREATE POLICY ad_creatives_owner_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'ad-creatives'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS ad_creatives_owner_update ON storage.objects;
CREATE POLICY ad_creatives_owner_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'ad-creatives'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  )
  WITH CHECK (
    bucket_id = 'ad-creatives'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  );

DROP POLICY IF EXISTS ad_creatives_owner_delete ON storage.objects;
CREATE POLICY ad_creatives_owner_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'ad-creatives'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  );

-- Private payment evidence bucket. Store object paths, never public URLs, in payment_proof_url.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ad-payment-proofs',
  'ad-payment-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS ad_payment_proof_owner_upload ON storage.objects;
CREATE POLICY ad_payment_proof_owner_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'ad-payment-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS ad_payment_proof_owner_or_admin_read ON storage.objects;
CREATE POLICY ad_payment_proof_owner_or_admin_read
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'ad-payment-proofs'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.is_admin()
    )
  );


-- Backfill after all additive fields and guards exist.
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
) NOT VALID;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ad_events_event_source_check'
      AND conrelid = 'public.ad_events'::regclass
  ) THEN
    ALTER TABLE public.ad_events
      ADD CONSTRAINT ad_events_event_source_check
      CHECK (event_source IS NULL OR event_source = 'trusted_edge') NOT VALID;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ad_events_risk_class_check'
      AND conrelid = 'public.ad_events'::regclass
  ) THEN
    ALTER TABLE public.ad_events
      ADD CONSTRAINT ad_events_risk_class_check
      CHECK (risk_class IS NULL OR risk_class IN ('unscored', 'low', 'medium', 'high')) NOT VALID;
  END IF;
END;
$event_checks$;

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
REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, authenticated;

GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot
) ON public.ad_events TO anon, authenticated;

-- Private trigger worker; it is not an API RPC and cannot be invoked by client roles.
CREATE OR REPLACE FUNCTION private.sync_paid_banner_delivery(p_booking_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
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
    AND c.payment_method = 'manual'
    AND c.payment_proof_url IS NOT NULL
    AND c.approved_by IS NOT NULL
    AND c.approved_at IS NOT NULL
    AND c.payment_verified_by IS NOT NULL
    AND c.payment_verified_at IS NOT NULL
    AND b.slot = c.slot
    AND b.start_date = c.start_date
    AND b.end_date = c.end_date;
END;
$function$;

REVOKE ALL ON FUNCTION private.sync_paid_banner_delivery(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.sync_paid_banner_booking_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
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
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_booking_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.paid_banner_delivery WHERE campaign_id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM NEW.status THEN
    UPDATE public.ad_bookings
    SET status = 'cancelled', hold_expires_at = NULL
    WHERE campaign_id = NEW.id AND status <> 'cancelled';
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
SET search_path = pg_catalog, public, private, pg_temp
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


-- Extend the existing guard so advertisers cannot set prices, counters, approvals or payment verification.
CREATE OR REPLACE FUNCTION private.enforce_campaign_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF coalesce(auth.jwt()->>'role', '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT private.consume_public_write_limit('paid_campaign_create', NEW.advertiser_id, 5, 3600) THEN
      RAISE EXCEPTION 'Too many campaign drafts. Please try again later.';
    END IF;
    NEW.status := 'draft';
    NEW.payment_status := 'pending';
    NEW.payment_method := 'manual';
    NEW.payment_proof_url := NULL;
    NEW.total_impressions := 0;
    NEW.total_clicks := 0;
    NEW.approved_by := NULL;
    NEW.approved_at := NULL;
    NEW.payment_verified_by := NULL;
    NEW.payment_verified_at := NULL;
    NEW.submitted_at := NULL;
    NEW.rejection_reason := NULL;
  ELSE
    IF NEW.status NOT IN ('draft', 'submitted', 'pending_review') THEN
      NEW.status := OLD.status;
    END IF;
    IF NEW.payment_status NOT IN ('pending', 'uploaded') THEN
      NEW.payment_status := OLD.payment_status;
    END IF;
    NEW.payment_method := 'manual';
    NEW.total_impressions := OLD.total_impressions;
    NEW.total_clicks := OLD.total_clicks;
    NEW.approved_by := OLD.approved_by;
    NEW.approved_at := OLD.approved_at;
    NEW.payment_verified_by := OLD.payment_verified_by;
    NEW.payment_verified_at := OLD.payment_verified_at;
    NEW.submitted_at := OLD.submitted_at;
    NEW.rejection_reason := OLD.rejection_reason;

    IF NEW.status IN ('submitted', 'pending_review')
       AND OLD.status IS DISTINCT FROM NEW.status
       AND NOT EXISTS (SELECT 1 FROM public.ad_bookings b WHERE b.campaign_id = NEW.id) THEN
      RAISE EXCEPTION 'A booking is required before submitting a campaign';
    END IF;

    IF NEW.payment_proof_url IS DISTINCT FROM OLD.payment_proof_url
       AND NEW.payment_proof_url IS NOT NULL
       AND NEW.payment_proof_url !~ ('^' || auth.uid()::text || '/' || NEW.id::text || '/') THEN
      RAISE EXCEPTION 'Payment evidence must be stored in your private campaign folder';
    END IF;

    IF NEW.payment_status = 'uploaded'
       AND (NEW.payment_proof_url IS NULL
         OR NEW.payment_proof_url !~ ('^' || auth.uid()::text || '/' || NEW.id::text || '/')) THEN
      RAISE EXCEPTION 'Upload payment evidence to your private campaign folder first';
    END IF;

    IF OLD.status IN ('approved', 'active') THEN
      NEW.title := OLD.title;
      NEW.description := OLD.description;
      NEW.target_url := OLD.target_url;
      NEW.banner_desktop_url := OLD.banner_desktop_url;
      NEW.banner_mobile_url := OLD.banner_mobile_url;
      NEW.slot := OLD.slot;
      NEW.start_date := OLD.start_date;
      NEW.end_date := OLD.end_date;
      NEW.duration_days := OLD.duration_days;
    END IF;
  END IF;

  IF NEW.target_url !~* '^https?://' THEN
    RAISE EXCEPTION 'Campaign destination must use HTTP or HTTPS';
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.enforce_campaign_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_campaign_status ON public.ad_campaigns;
CREATE TRIGGER enforce_campaign_status
BEFORE INSERT OR UPDATE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.enforce_campaign_status();

DROP FUNCTION IF EXISTS public.enforce_campaign_status();

CREATE OR REPLACE FUNCTION private.enforce_moderation_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF coalesce(auth.jwt()->>'role', '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
  ELSE
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.enforce_moderation_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_moderation_status ON public.ad_bookings;
CREATE TRIGGER enforce_moderation_status
BEFORE INSERT OR UPDATE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.enforce_moderation_status();

DROP FUNCTION IF EXISTS public.enforce_moderation_status();

-- Commercial inventory and fixed-price reservation metadata.
ALTER TABLE public.banner_slots
  ADD COLUMN IF NOT EXISTS sales_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_exclusive boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS capacity integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS price_per_day numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'MAD',
  ADD COLUMN IF NOT EXISTS min_duration_days integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS max_duration_days integer NOT NULL DEFAULT 90;

ALTER TABLE public.banner_slots
  DROP CONSTRAINT IF EXISTS banner_slots_capacity_check,
  ADD CONSTRAINT banner_slots_capacity_check CHECK (capacity >= 1),
  DROP CONSTRAINT IF EXISTS banner_slots_price_per_day_check,
  ADD CONSTRAINT banner_slots_price_per_day_check CHECK (price_per_day >= 0),
  DROP CONSTRAINT IF EXISTS banner_slots_duration_range_check,
  ADD CONSTRAINT banner_slots_duration_range_check
    CHECK (min_duration_days >= 1 AND max_duration_days >= min_duration_days);

ALTER TABLE public.ad_campaigns
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_by uuid,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

ALTER TABLE public.ad_bookings
  ADD COLUMN IF NOT EXISTS price_snapshot numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'MAD',
  ADD COLUMN IF NOT EXISTS hold_expires_at timestamptz;

-- Seed only placements already rendered by the current site wrappers.
-- Sales remain disabled until an administrator configures the price and enables each placement.
INSERT INTO public.banner_slots (page, slot, desktop_sizes, mobile_sizes, is_active, sales_enabled)
VALUES
  ('home', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('category', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('item_details', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('listings', 'top', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('home', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('category', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('item_details', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('listings', 'sidebar', ARRAY['300x250'], ARRAY['300x250'], true, false),
  ('home', 'bottom', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('category', 'bottom', ARRAY['728x90'], ARRAY['320x100'], true, false),
  ('listings', 'bottom', ARRAY['728x90'], ARRAY['320x100'], true, false)
ON CONFLICT (page, slot) DO NOTHING;


CREATE UNIQUE INDEX IF NOT EXISTS ad_bookings_campaign_uidx
  ON public.ad_bookings (campaign_id);

-- Inventory is visible to signed-in advertisers only when it is active and for sale.
DROP POLICY IF EXISTS banner_slots_public_read ON public.banner_slots;
CREATE POLICY banner_slots_advertiser_read
  ON public.banner_slots
  FOR SELECT
  TO authenticated
  USING (is_active = true AND sales_enabled = true);

-- Advertisers can edit their own draft/submitted campaign fields, but status/payment
-- triggers continue to prevent them from approving or verifying payment.
DROP POLICY IF EXISTS ad_campaigns_owner_update ON public.ad_campaigns;
CREATE POLICY ad_campaigns_owner_update
  ON public.ad_campaigns
  FOR UPDATE
  TO authenticated
  USING (
    advertiser_id = (SELECT auth.uid())
    AND (
      status IN ('draft', 'submitted', 'pending_review')
      OR (status IN ('approved', 'active') AND payment_status IN ('rejected', 'uploaded'))
    )
  )
  WITH CHECK (
    advertiser_id = (SELECT auth.uid())
    AND (
      status IN ('draft', 'submitted', 'pending_review')
      OR (status IN ('approved', 'active') AND payment_status IN ('rejected', 'uploaded'))
    )
  );

DROP POLICY IF EXISTS ad_bookings_owner_insert ON public.ad_bookings;
CREATE POLICY ad_bookings_owner_insert
  ON public.ad_bookings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.ad_campaigns AS c
      WHERE c.id = ad_bookings.campaign_id
        AND c.advertiser_id = (SELECT auth.uid())
        AND c.status = 'draft'
    )
  );

CREATE TABLE IF NOT EXISTS public.ad_campaign_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid,
  booking_id uuid,
  actor_id uuid,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ad_campaign_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ad_campaign_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ad_campaign_audit TO authenticated;
DROP POLICY IF EXISTS ad_campaign_audit_admin_or_owner_read ON public.ad_campaign_audit;
CREATE POLICY ad_campaign_audit_admin_or_owner_read
  ON public.ad_campaign_audit
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.ad_campaigns AS c
      WHERE c.id = ad_campaign_audit.campaign_id
        AND c.advertiser_id = (SELECT auth.uid())
    )
  );

CREATE TABLE IF NOT EXISTS public.ad_campaign_creatives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL,
  title text NOT NULL,
  target_url text NOT NULL,
  banner_desktop_url text,
  banner_mobile_url text,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ad_campaign_creatives ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ad_campaign_creatives FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ad_campaign_creatives TO authenticated;
DROP POLICY IF EXISTS ad_campaign_creatives_admin_or_owner_read ON public.ad_campaign_creatives;
CREATE POLICY ad_campaign_creatives_admin_or_owner_read
  ON public.ad_campaign_creatives
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.ad_campaigns AS c
      WHERE c.id = ad_campaign_creatives.campaign_id
        AND c.advertiser_id = (SELECT auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION private.validate_paid_booking_inventory()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_campaign public.ad_campaigns%ROWTYPE;
  v_slot public.banner_slots%ROWTYPE;
  v_duration integer;
  v_overlaps integer;
BEGIN
  IF NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_campaign
  FROM public.ad_campaigns
  WHERE id = NEW.campaign_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Campaign does not exist';
  END IF;

  IF coalesce(auth.uid(), v_campaign.advertiser_id) <> v_campaign.advertiser_id
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Campaign owner mismatch';
  END IF;

  IF v_campaign.slot <> NEW.slot
     OR v_campaign.start_date <> NEW.start_date
     OR v_campaign.end_date <> NEW.end_date THEN
    RAISE EXCEPTION 'Booking placement and dates must match the campaign';
  END IF;

  SELECT * INTO v_slot
  FROM public.banner_slots
  WHERE page = NEW.page AND slot = NEW.slot
  FOR UPDATE;

  IF NOT FOUND OR NOT v_slot.is_active OR NOT v_slot.sales_enabled THEN
    RAISE EXCEPTION 'This advertising placement is not available for sale';
  END IF;

  IF NEW.end_date < NEW.start_date
     OR NEW.start_date < timezone('Africa/Casablanca', now())::date THEN
    RAISE EXCEPTION 'Booking dates must be valid and cannot start in the past';
  END IF;

  v_duration := NEW.end_date - NEW.start_date + 1;
  IF v_duration <> v_campaign.duration_days THEN
    RAISE EXCEPTION 'Booking duration must match the campaign duration';
  END IF;

  IF NOT v_slot.sales_enabled OR v_slot.price_per_day <= 0 THEN
    RAISE EXCEPTION 'This placement has no active commercial price';
  END IF;

  IF v_duration < v_slot.min_duration_days
     OR v_duration > v_slot.max_duration_days THEN
    RAISE EXCEPTION 'Booking duration is outside the permitted range';
  END IF;

  IF NEW.status = 'pending' AND NOT public.is_admin() THEN
    IF (
      SELECT count(*)
      FROM public.ad_bookings AS pending_booking
      JOIN public.ad_campaigns AS pending_campaign
        ON pending_campaign.id = pending_booking.campaign_id
      WHERE pending_campaign.advertiser_id = v_campaign.advertiser_id
        AND pending_booking.status = 'pending'
        AND pending_booking.hold_expires_at > now()
        AND pending_booking.id IS DISTINCT FROM NEW.id
    ) >= 3 THEN
      RAISE EXCEPTION 'You already have three active unpaid booking holds';
    END IF;
  END IF;

  -- Serialize reservations per placement to prevent concurrent overbooking.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.page || ':' || NEW.slot, 0));

  SELECT count(*) INTO v_overlaps
  FROM public.ad_bookings AS b
  WHERE b.page = NEW.page
    AND b.slot = NEW.slot
    AND b.id IS DISTINCT FROM NEW.id
    AND b.start_date <= NEW.end_date
    AND b.end_date >= NEW.start_date
    AND (
      b.status = 'confirmed'
      OR (b.status = 'pending' AND b.hold_expires_at > now())
    );

  IF v_slot.is_exclusive AND v_overlaps > 0 THEN
    RAISE EXCEPTION 'This exclusive placement is already reserved for the selected dates';
  ELSIF NOT v_slot.is_exclusive AND v_overlaps >= v_slot.capacity THEN
    RAISE EXCEPTION 'The selected placement has reached its booking capacity';
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.price_snapshot := v_slot.price_per_day * v_duration;
    NEW.currency := v_slot.currency;
  ELSIF NEW.start_date IS DISTINCT FROM OLD.start_date
     OR NEW.end_date IS DISTINCT FROM OLD.end_date
     OR NEW.page IS DISTINCT FROM OLD.page
     OR NEW.slot IS DISTINCT FROM OLD.slot THEN
    NEW.price_snapshot := v_slot.price_per_day * v_duration;
    NEW.currency := v_slot.currency;
  END IF;

  IF NEW.status = 'pending' THEN
    IF TG_OP = 'INSERT' OR NEW.hold_expires_at IS NULL OR NEW.hold_expires_at <= now() THEN
      NEW.hold_expires_at := now() + interval '24 hours';
    END IF;
  ELSE
    NEW.hold_expires_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.validate_paid_booking_inventory() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS validate_paid_booking_inventory ON public.ad_bookings;
CREATE TRIGGER validate_paid_booking_inventory
BEFORE INSERT OR UPDATE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.validate_paid_booking_inventory();

CREATE OR REPLACE FUNCTION private.audit_paid_campaign_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_campaign_id uuid;
  v_actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_campaign_id := OLD.id;
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'campaign_deleted', jsonb_build_object('title', OLD.title));
    RETURN OLD;
  END IF;

  v_campaign_id := NEW.id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'campaign_created', jsonb_build_object('status', NEW.status));
    INSERT INTO public.ad_campaign_creatives(campaign_id, title, target_url, banner_desktop_url, banner_mobile_url, changed_by)
    VALUES (NEW.id, NEW.title, NEW.target_url, NEW.banner_desktop_url, NEW.banner_mobile_url, v_actor);
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'status_changed', jsonb_build_object('from', OLD.status, 'to', NEW.status));
  END IF;

  IF OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'payment_status_changed', jsonb_build_object('from', OLD.payment_status, 'to', NEW.payment_status));
  END IF;

  IF OLD.title IS DISTINCT FROM NEW.title
     OR OLD.target_url IS DISTINCT FROM NEW.target_url
     OR OLD.banner_desktop_url IS DISTINCT FROM NEW.banner_desktop_url
     OR OLD.banner_mobile_url IS DISTINCT FROM NEW.banner_mobile_url THEN
    INSERT INTO public.ad_campaign_creatives(campaign_id, title, target_url, banner_desktop_url, banner_mobile_url, changed_by)
    VALUES (NEW.id, NEW.title, NEW.target_url, NEW.banner_desktop_url, NEW.banner_mobile_url, v_actor);
    INSERT INTO public.ad_campaign_audit(campaign_id, actor_id, action, details)
    VALUES (v_campaign_id, v_actor, 'creative_updated', jsonb_build_object('creative_version_created', true));
  END IF;

  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.audit_paid_campaign_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_paid_campaign_changes ON public.ad_campaigns;
CREATE TRIGGER audit_paid_campaign_changes
AFTER INSERT OR UPDATE OR DELETE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.audit_paid_campaign_changes();

CREATE OR REPLACE FUNCTION private.audit_paid_booking_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
DECLARE
  v_booking public.ad_bookings%ROWTYPE;
  v_action text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_booking := OLD;
    v_action := 'booking_deleted';
  ELSIF TG_OP = 'INSERT' THEN
    v_booking := NEW;
    v_action := 'booking_created';
  ELSE
    v_booking := NEW;
    v_action := 'booking_updated';
  END IF;

  INSERT INTO public.ad_campaign_audit(campaign_id, booking_id, actor_id, action, details)
  VALUES (
    v_booking.campaign_id,
    v_booking.id,
    auth.uid(),
    v_action,
    jsonb_build_object(
      'page', v_booking.page,
      'slot', v_booking.slot,
      'start_date', v_booking.start_date,
      'end_date', v_booking.end_date,
      'status', v_booking.status,
      'price_snapshot', v_booking.price_snapshot,
      'currency', v_booking.currency
    )
  );

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.audit_paid_booking_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_paid_booking_changes ON public.ad_bookings;
CREATE TRIGGER audit_paid_booking_changes
AFTER INSERT OR UPDATE OR DELETE ON public.ad_bookings
FOR EACH ROW EXECUTE FUNCTION private.audit_paid_booking_changes();

CREATE OR REPLACE FUNCTION private.audit_paid_inventory_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    OLD.sales_enabled IS DISTINCT FROM NEW.sales_enabled
    OR OLD.is_exclusive IS DISTINCT FROM NEW.is_exclusive
    OR OLD.capacity IS DISTINCT FROM NEW.capacity
    OR OLD.price_per_day IS DISTINCT FROM NEW.price_per_day
    OR OLD.currency IS DISTINCT FROM NEW.currency
    OR OLD.min_duration_days IS DISTINCT FROM NEW.min_duration_days
    OR OLD.max_duration_days IS DISTINCT FROM NEW.max_duration_days
    OR OLD.is_active IS DISTINCT FROM NEW.is_active
  ) THEN
    INSERT INTO public.ad_campaign_audit(actor_id, action, details)
    VALUES (
      auth.uid(),
      'inventory_updated',
      jsonb_build_object(
        'page', NEW.page,
        'slot', NEW.slot,
        'old_price_per_day', OLD.price_per_day,
        'new_price_per_day', NEW.price_per_day,
        'old_exclusive', OLD.is_exclusive,
        'new_exclusive', NEW.is_exclusive,
        'old_capacity', OLD.capacity,
        'new_capacity', NEW.capacity,
        'old_sales_enabled', OLD.sales_enabled,
        'new_sales_enabled', NEW.sales_enabled
      )
    );
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.audit_paid_inventory_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS audit_paid_inventory_changes ON public.banner_slots;
CREATE TRIGGER audit_paid_inventory_changes
AFTER UPDATE ON public.banner_slots
FOR EACH ROW EXECUTE FUNCTION private.audit_paid_inventory_changes();

CREATE OR REPLACE FUNCTION private.set_paid_campaign_review_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private, pg_temp
AS $function$
BEGIN
  IF public.is_admin() THEN
    IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM NEW.status THEN
      IF NOT EXISTS (SELECT 1 FROM public.ad_bookings b WHERE b.campaign_id = NEW.id AND b.status = 'confirmed') THEN
        RAISE EXCEPTION 'A confirmed booking is required before campaign approval';
      END IF;
      NEW.approved_by := auth.uid();
      NEW.approved_at := now();
      NEW.rejection_reason := NULL;
    END IF;
    IF NEW.payment_status = 'verified' AND OLD.payment_status IS DISTINCT FROM NEW.payment_status THEN
      IF NEW.payment_proof_url IS NULL THEN
        RAISE EXCEPTION 'Payment evidence is required before verification';
      END IF;
      NEW.payment_verified_by := auth.uid();
      NEW.payment_verified_at := now();
    END IF;
    IF NEW.status = 'rejected' AND OLD.status IS DISTINCT FROM NEW.status THEN
      NEW.approved_by := auth.uid();
      NEW.approved_at := now();
    END IF;
  END IF;
  IF NEW.status = 'submitted' AND OLD.status IS DISTINCT FROM NEW.status THEN
    NEW.submitted_at := now();
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.set_paid_campaign_review_metadata() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS set_paid_campaign_review_metadata ON public.ad_campaigns;
CREATE TRIGGER set_paid_campaign_review_metadata
BEFORE UPDATE ON public.ad_campaigns
FOR EACH ROW EXECUTE FUNCTION private.set_paid_campaign_review_metadata();


-- Public creative assets are separate from private payment evidence.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ad-creatives',
  'ad-creatives',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS ad_creatives_public_read ON storage.objects;
CREATE POLICY ad_creatives_public_read
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'ad-creatives');

DROP POLICY IF EXISTS ad_creatives_owner_upload ON storage.objects;
CREATE POLICY ad_creatives_owner_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'ad-creatives'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS ad_creatives_owner_update ON storage.objects;
CREATE POLICY ad_creatives_owner_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'ad-creatives'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  )
  WITH CHECK (
    bucket_id = 'ad-creatives'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  );

DROP POLICY IF EXISTS ad_creatives_owner_delete ON storage.objects;
CREATE POLICY ad_creatives_owner_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'ad-creatives'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR public.is_admin())
  );

-- Private payment evidence bucket. Store object paths, never public URLs, in payment_proof_url.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ad-payment-proofs',
  'ad-payment-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS ad_payment_proof_owner_upload ON storage.objects;
CREATE POLICY ad_payment_proof_owner_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'ad-payment-proofs'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS ad_payment_proof_owner_or_admin_read ON storage.objects;
CREATE POLICY ad_payment_proof_owner_or_admin_read
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'ad-payment-proofs'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR public.is_admin()
    )
  );


-- Backfill after all additive fields and guards exist.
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
