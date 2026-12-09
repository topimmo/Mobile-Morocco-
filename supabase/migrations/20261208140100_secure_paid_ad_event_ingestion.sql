-- Replace direct browser writes to commercial ad_events with trusted Edge ingestion.
-- Apply after 20261208140000_secure_paid_campaign_delivery.sql.
BEGIN;

ALTER TABLE public.ad_events
  ALTER COLUMN event_key TYPE text USING event_key::text;

ALTER TABLE public.ad_events
  ADD COLUMN IF NOT EXISTS validated_at timestamptz,
  ADD COLUMN IF NOT EXISTS event_source text,
  ADD COLUMN IF NOT EXISTS risk_class text;

-- Rebuild as a full unique index. PostgreSQL allows multiple NULL values.
DROP INDEX IF EXISTS public.ad_events_event_key_uidx;
CREATE UNIQUE INDEX ad_events_event_key_uidx ON public.ad_events (event_key);

ALTER TABLE public.ad_events DROP CONSTRAINT IF EXISTS ad_events_event_key_format_check;
ALTER TABLE public.ad_events ADD CONSTRAINT ad_events_event_key_format_check
  CHECK (event_key IS NULL OR (length(event_key) = 64 AND event_key !~ '[^0-9a-f]')) NOT VALID;
ALTER TABLE public.ad_events DROP CONSTRAINT IF EXISTS ad_events_event_source_check;
ALTER TABLE public.ad_events ADD CONSTRAINT ad_events_event_source_check
  CHECK (event_source IS NULL OR event_source = 'trusted_edge') NOT VALID;
ALTER TABLE public.ad_events DROP CONSTRAINT IF EXISTS ad_events_risk_class_check;
ALTER TABLE public.ad_events ADD CONSTRAINT ad_events_risk_class_check
  CHECK (risk_class IS NULL OR risk_class IN ('unscored', 'low', 'medium', 'high')) NOT VALID;

CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE IF NOT EXISTS private.commercial_ad_event_rate_buckets (
  ip_hash text NOT NULL CHECK (length(ip_hash) = 64 AND ip_hash !~ '[^0-9a-f]'),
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
AS '
DECLARE
  v_hit integer;
  v_allowed boolean;
BEGIN
  INSERT INTO private.commercial_ad_event_rate_buckets(ip_hash, scope, bucket_start, hit_count)
  VALUES (p_ip_hash, p_scope, p_bucket_start, 1)
  ON CONFLICT (ip_hash, scope, bucket_start)
  DO UPDATE SET hit_count = private.commercial_ad_event_rate_buckets.hit_count + 1
  WHERE private.commercial_ad_event_rate_buckets.hit_count < p_limit
  RETURNING hit_count INTO v_hit;
  v_allowed := FOUND;

  IF random() < 0.01 THEN
    DELETE FROM private.commercial_ad_event_rate_buckets
    WHERE bucket_start < clock_timestamp() - interval ''2 hours'';
  END IF;

  RETURN v_allowed;
END;
';
REVOKE ALL ON FUNCTION private.consume_commercial_ad_event_rate_bucket(text, text, integer, timestamptz) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.allow_commercial_ad_event_issue(
  p_ip_hash text, p_page text, p_slot text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS '
DECLARE v_bucket timestamptz := date_trunc(''minute'', clock_timestamp());
BEGIN
  IF p_ip_hash IS NULL OR length(p_ip_hash) <> 64 OR p_ip_hash ~ ''[^0-9a-f]''
     OR p_page IS NULL OR length(p_page) > 64
     OR p_slot IS NULL OR p_slot NOT IN (''top'', ''bottom'', ''sidebar'') THEN
    RETURN false;
  END IF;
  IF NOT private.consume_commercial_ad_event_rate_bucket(p_ip_hash, ''global'', 60, v_bucket) THEN
    RETURN false;
  END IF;
  RETURN private.consume_commercial_ad_event_rate_bucket(
    p_ip_hash, ''slot:'' || p_page || '':'' || p_slot, 20, v_bucket
  );
END;
';
REVOKE ALL ON FUNCTION public.allow_commercial_ad_event_issue(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION public.allow_commercial_ad_event_issue(text, text, text) TO service_role;

DROP POLICY IF EXISTS ad_events_track ON public.ad_events;
REVOKE INSERT ON TABLE public.ad_events FROM PUBLIC, anon, authenticated;
REVOKE INSERT (event_key, campaign_id, booking_id, event_type, page, slot) ON public.ad_events FROM PUBLIC, anon, authenticated;
GRANT INSERT (event_key, campaign_id, booking_id, event_type, page, slot, validated_at, event_source, risk_class)
  ON public.ad_events TO service_role;

-- Browser clients cannot write ad events. The commercial-ad-events Edge Function
-- verifies a short-lived HMAC token and writes with the service-role key.
NOTIFY pgrst, 'reload schema';
COMMIT;
