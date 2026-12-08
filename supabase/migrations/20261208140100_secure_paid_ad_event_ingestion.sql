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

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.commercial_ad_event_rate_buckets (
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[0-9a-f]{64}

REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot,
  validated_at, event_source, risk_class
) ON public.ad_events TO service_role;

-- Browser clients cannot write ad events. The commercial-ad-events Edge Function
-- verifies the short-lived HMAC token and writes with the service-role key.
COMMIT;
),
  scope text NOT NULL,
  bucket_start timestamptz NOT NULL,
  hit_count integer NOT NULL DEFAULT 0 CHECK (hit_count >= 0),
  PRIMARY KEY (ip_hash, scope, bucket_start)
);
ALTER TABLE private.commercial_ad_event_rate_buckets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.commercial_ad_event_rate_buckets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.consume_commercial_ad_event_rate_bucket(
  p_ip_hash text, p_scope text, p_limit integer, p_bucket_start timestamptz
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $rate_bucket$
DECLARE v_hit integer;
BEGIN
  INSERT INTO private.commercial_ad_event_rate_buckets(ip_hash, scope, bucket_start, hit_count)
  VALUES (p_ip_hash, p_scope, p_bucket_start, 1)
  ON CONFLICT (ip_hash, scope, bucket_start)
  DO UPDATE SET hit_count = private.commercial_ad_event_rate_buckets.hit_count + 1
  WHERE private.commercial_ad_event_rate_buckets.hit_count < p_limit
  RETURNING hit_count INTO v_hit;
  RETURN FOUND;
END;
$rate_bucket$;
REVOKE ALL ON FUNCTION private.consume_commercial_ad_event_rate_bucket(text, text, integer, timestamptz) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.allow_commercial_ad_event_issue(
  p_ip_hash text, p_page text, p_slot text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $allow_event_issue$
DECLARE v_bucket timestamptz := date_trunc('minute', clock_timestamp());
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}

REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot,
  validated_at, event_source, risk_class
) ON public.ad_events TO service_role;

-- Browser clients cannot write ad events. The commercial-ad-events Edge Function
-- verifies the short-lived HMAC token and writes with the service-role key.
COMMIT;

     OR p_page IS NULL OR length(p_page) > 64
     OR p_slot NOT IN ('top', 'bottom', 'sidebar') THEN
    RETURN false;
  END IF;
  IF NOT private.consume_commercial_ad_event_rate_bucket(p_ip_hash, 'global', 60, v_bucket) THEN
    RETURN false;
  END IF;
  RETURN private.consume_commercial_ad_event_rate_bucket(
    p_ip_hash, 'slot:' || p_page || ':' || p_slot, 20, v_bucket
  );
END;
$allow_event_issue$;
REVOKE ALL ON FUNCTION public.allow_commercial_ad_event_issue(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION public.allow_commercial_ad_event_issue(text, text, text) TO service_role;

DROP POLICY IF EXISTS ad_events_track ON public.ad_events;

REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT (
  event_key, campaign_id, booking_id, event_type, page, slot,
  validated_at, event_source, risk_class
) ON public.ad_events TO service_role;

-- Browser clients cannot write ad events. The commercial-ad-events Edge Function
-- verifies the short-lived HMAC token and writes with the service-role key.
COMMIT;
