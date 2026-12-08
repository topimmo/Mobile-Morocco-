-- Replace direct browser writes to commercial ad_events with trusted Edge ingestion.
-- Apply after 20261208140000_secure_paid_campaign_delivery.sql.
BEGIN;

DO $event_key_type$
DECLARE
  v_type text;
BEGIN
  SELECT data_type INTO v_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'ad_events'
    AND column_name = 'event_key';

  IF v_type = 'uuid' THEN
    ALTER TABLE public.ad_events
      ALTER COLUMN event_key TYPE text USING event_key::text;
  ELSIF v_type IS NULL THEN
    ALTER TABLE public.ad_events ADD COLUMN event_key text;
  ELSIF v_type <> 'text' THEN
    RAISE EXCEPTION 'Unsupported ad_events.event_key type: %', v_type;
  END IF;
END;
$event_key_type$;

ALTER TABLE public.ad_events
  ADD COLUMN IF NOT EXISTS validated_at timestamptz,
  ADD COLUMN IF NOT EXISTS event_source text,
  ADD COLUMN IF NOT EXISTS risk_class text;

-- Rebuild the index as a full unique index. PostgreSQL permits multiple NULLs,
-- and PostgREST can infer this index for on_conflict=event_key.
DROP INDEX IF EXISTS public.ad_events_event_key_uidx;

DO $event_key_duplicates$
BEGIN
  IF EXISTS (
    SELECT event_key
    FROM public.ad_events
    WHERE event_key IS NOT NULL
    GROUP BY event_key
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate ad_events.event_key values must be reconciled before secure event ingestion';
  END IF;
END;
$event_key_duplicates$;

CREATE UNIQUE INDEX ad_events_event_key_uidx
  ON public.ad_events (event_key);

DO $event_metadata_checks$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ad_events_event_key_format_check'
      AND conrelid = 'public.ad_events'::regclass
  ) THEN
    ALTER TABLE public.ad_events
      ADD CONSTRAINT ad_events_event_key_format_check
      CHECK (event_key IS NULL OR event_key ~ '^[0-9a-f]{64}$') NOT VALID;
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
$event_metadata_checks$;

DROP POLICY IF EXISTS ad_events_track ON public.ad_events;

REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot,
  validated_at, event_source, risk_class
) ON public.ad_events TO service_role;

-- Browser clients cannot write ad events. The commercial-ad-events Edge Function
-- verifies the short-lived HMAC token and writes with the service-role key.
COMMIT;
