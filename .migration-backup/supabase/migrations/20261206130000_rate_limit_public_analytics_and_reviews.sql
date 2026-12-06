-- Rate-limit public analytics RPCs and anonymous review/event inserts.
-- Limits are keyed by a salted hash of the proxy-provided client IP, target and scope.
-- No raw IP address is persisted. Over-limit analytics events are dropped without
-- failing the page request; over-limit review inserts return no inserted row.

BEGIN;

CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS private.public_write_rate_limit_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  hash_salt text NOT NULL
);

INSERT INTO private.public_write_rate_limit_config (singleton, hash_salt)
VALUES (true, gen_random_uuid()::text)
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS private.public_write_rate_limit_buckets (
  scope text NOT NULL,
  target_id uuid NOT NULL,
  ip_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  event_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, target_id, ip_hash)
);

CREATE INDEX IF NOT EXISTS public_write_rate_limit_buckets_window_idx
  ON private.public_write_rate_limit_buckets (window_start);

ALTER TABLE private.public_write_rate_limit_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.public_write_rate_limit_buckets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.public_write_rate_limit_config FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE private.public_write_rate_limit_buckets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.consume_public_write_limit(
  p_scope text,
  p_target_id uuid,
  p_max_events integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private, auth, extensions, pg_temp
AS $function$
DECLARE
  v_headers jsonb;
  v_ip text;
  v_salt text;
  v_ip_hash text;
  v_window_start timestamptz;
  v_count integer;
BEGIN
  IF p_scope IS NULL OR p_target_id IS NULL
     OR p_max_events < 1 OR p_window_seconds < 1 THEN
    RETURN false;
  END IF;

  v_headers := COALESCE(
    NULLIF(current_setting('request.headers', true), '')::jsonb,
    '{}'::jsonb
  );

  -- Trust only the edge-provided Cloudflare client IP. Do not trust arbitrary
  -- X-Forwarded-For values supplied by callers. If the trusted header is absent,
  -- fall back to the authenticated user ID or best-effort client headers.
  v_ip := NULLIF(btrim(v_headers->>'cf-connecting-ip'), '');

  IF v_ip IS NULL THEN
    -- Fallback identity avoids a single shared global bucket if the proxy header
    -- is unavailable. User-Agent is spoofable, so this is best-effort only.
    v_ip := 'fallback:' || COALESCE(
      auth.uid()::text,
      NULLIF(v_headers->>'user-agent', ''),
      NULLIF(v_headers->>'x-client-info', ''),
      'unknown-client'
    );
  END IF;

  SELECT c.hash_salt
    INTO STRICT v_salt
  FROM private.public_write_rate_limit_config c
  WHERE c.singleton = true;

  v_ip_hash := encode(
    extensions.digest(convert_to(v_ip || ':' || v_salt, 'UTF8'), 'sha256'),
    'hex'
  );

  v_window_start := to_timestamp(
    floor(extract(epoch FROM clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  INSERT INTO private.public_write_rate_limit_buckets AS current_bucket
    (scope, target_id, ip_hash, window_start, event_count)
  VALUES
    (p_scope, p_target_id, v_ip_hash, v_window_start, 1)
  ON CONFLICT (scope, target_id, ip_hash)
  DO UPDATE SET
    window_start = EXCLUDED.window_start,
    event_count = CASE
      WHEN current_bucket.window_start = EXCLUDED.window_start
        THEN current_bucket.event_count + 1
      ELSE 1
    END
  RETURNING event_count INTO v_count;

  -- Sweep a bounded batch of expired buckets on each write. This avoids
  -- relying on a low-probability random cleanup while keeping each call bounded.
  DELETE FROM private.public_write_rate_limit_buckets
  WHERE ctid IN (
    SELECT ctid
    FROM private.public_write_rate_limit_buckets
    WHERE window_start < now() - interval '48 hours'
    ORDER BY window_start
    LIMIT 500
  );

  RETURN v_count <= p_max_events;
END;
$function$;

REVOKE ALL ON FUNCTION private.consume_public_write_limit(text, uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.enforce_public_write_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private, auth, extensions, pg_temp
AS $function$
DECLARE
  v_headers jsonb;
  v_allowed boolean;
BEGIN
  IF COALESCE(auth.jwt()->>'role', '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'store_reviews' THEN
    v_allowed := private.consume_public_write_limit(
      'store_review',
      NEW.store_id,
      3,
      3600
    );

    IF NOT v_allowed THEN
      RAISE EXCEPTION 'Too many review submissions. Please try again later.'
        USING ERRCODE = 'P0001';
    END IF;

    NEW.reviewer_name := left(btrim(NEW.reviewer_name), 120);
    IF NEW.reviewer_name = '' THEN
      RAISE EXCEPTION 'Reviewer name is required'
        USING ERRCODE = '22023';
    END IF;

    IF NEW.reviewer_phone IS NOT NULL THEN
      -- Store a normalized phone value only. Accept international numbers with
      -- 8-15 digits; reject letters, embedded plus signs and oversized payloads.
      NEW.reviewer_phone := NULLIF(
        regexp_replace(btrim(NEW.reviewer_phone), '[^0-9+]', '', 'g'),
        ''
      );
      IF NEW.reviewer_phone IS NOT NULL
         AND NEW.reviewer_phone !~ '^\\+?[0-9]{8,15}
  END IF;

  IF TG_TABLE_NAME = 'ad_events' THEN
    v_allowed := private.consume_public_write_limit(
      'ad_event:' || COALESCE(NEW.event_type, 'unknown'),
      NEW.campaign_id,
      40,
      60
    );

    IF NOT v_allowed THEN
      RETURN NULL;
    END IF;

    v_headers := COALESCE(
      NULLIF(current_setting('request.headers', true), '')::jsonb,
      '{}'::jsonb
    );
    NEW.created_at := now();
    NEW.ip_address := NULL;
    NEW.user_agent := left(COALESCE(v_headers->>'user-agent', ''), 512);
    NEW.page := left(btrim(NEW.page), 120);
    NEW.slot := left(btrim(NEW.slot), 80);
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_public_write_rate_limit()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS zz_public_write_rate_limit ON public.store_reviews;
CREATE TRIGGER zz_public_write_rate_limit
  BEFORE INSERT ON public.store_reviews
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_public_write_rate_limit();

DROP TRIGGER IF EXISTS zz_public_write_rate_limit ON public.ad_events;
CREATE TRIGGER zz_public_write_rate_limit
  BEFORE INSERT ON public.ad_events
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_public_write_rate_limit();

-- The existing SECURITY DEFINER RPCs are intentional public analytics endpoints.
-- Keep their narrow table/column allowlists, and add per-IP/per-target throttling.
CREATE OR REPLACE FUNCTION public.bump_counter(
  p_table text,
  p_id uuid,
  p_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_column text;
  v_limit integer;
  v_target_valid boolean;
BEGIN
  v_column := CASE p_type
    WHEN 'view' THEN 'view_count'
    WHEN 'whatsapp' THEN 'whatsapp_clicks'
    WHEN 'phone' THEN 'phone_clicks'
  END;

  IF v_column IS NULL
     OR p_table NOT IN ('stores', 'items', 'repair_services', 'repair_shops', 'listings') THEN
    RETURN;
  END IF;

  -- Validate the target before allocating a per-target rate-limit bucket.
  EXECUTE format(
    'SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1 AND status = ''approved'')',
    p_table
  ) INTO v_target_valid USING p_id;

  IF NOT COALESCE(v_target_valid, false) THEN
    RETURN;
  END IF;

  v_limit := CASE WHEN p_type = 'view' THEN 30 ELSE 10 END;

  IF NOT private.consume_public_write_limit(
    'counter:' || p_table || ':' || p_type,
    p_id,
    v_limit,
    60
  ) THEN
    RETURN;
  END IF;

  EXECUTE format(
    'UPDATE public.%I SET %I = COALESCE(%I, 0) + 1 WHERE id = $1 AND status = ''approved''',
    p_table,
    v_column,
    v_column
  ) USING p_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_ad_click(p_ad_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  -- Reject unknown or inactive ads before allocating a rate-limit bucket.
  IF NOT EXISTS (SELECT 1 FROM public.ads WHERE id = p_ad_id AND is_active = true) THEN
    RETURN;
  END IF;

  IF NOT private.consume_public_write_limit('ad_click', p_ad_id, 10, 60) THEN
    RETURN;
  END IF;

  UPDATE public.ads
  SET clicks = COALESCE(clicks, 0) + 1
  WHERE id = p_ad_id AND is_active = true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_ad_impression(p_ad_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  -- Reject unknown or inactive ads before allocating a rate-limit bucket.
  IF NOT EXISTS (SELECT 1 FROM public.ads WHERE id = p_ad_id AND is_active = true) THEN
    RETURN;
  END IF;

  IF NOT private.consume_public_write_limit('ad_impression', p_ad_id, 40, 60) THEN
    RETURN;
  END IF;

  UPDATE public.ads
  SET impressions = COALESCE(impressions, 0) + 1
  WHERE id = p_ad_id AND is_active = true;
END;
$function$;


-- Prevent advertiser-owned UPDATE policies from allowing direct metric inflation.
-- The public RPCs above run as their trusted function owner and can still update
-- these counters; authenticated owners cannot write the metrics directly.
CREATE OR REPLACE FUNCTION public.guard_ad_analytics_metrics()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF current_user IN ('postgres', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.impressions IS DISTINCT FROM OLD.impressions
     OR NEW.clicks IS DISTINCT FROM OLD.clicks THEN
    RAISE EXCEPTION 'Advertisement metrics are maintained by the analytics service'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_ad_analytics_metrics() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aa_guard_ad_analytics_metrics ON public.ads;
CREATE TRIGGER aa_guard_ad_analytics_metrics
  BEFORE UPDATE ON public.ads
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_ad_analytics_metrics();


COMMIT;
 THEN
        RAISE EXCEPTION 'Reviewer phone must contain 8-15 digits'
          USING ERRCODE = '22023';
      END IF;
    END IF;

    IF NEW.comment IS NOT NULL THEN
      NEW.comment := left(NEW.comment, 2000);
    END IF;

    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'ad_events' THEN
    v_allowed := private.consume_public_write_limit(
      'ad_event:' || COALESCE(NEW.event_type, 'unknown'),
      NEW.campaign_id,
      40,
      60
    );

    IF NOT v_allowed THEN
      RETURN NULL;
    END IF;

    v_headers := COALESCE(
      NULLIF(current_setting('request.headers', true), '')::jsonb,
      '{}'::jsonb
    );
    NEW.created_at := now();
    NEW.ip_address := NULL;
    NEW.user_agent := left(COALESCE(v_headers->>'user-agent', ''), 512);
    NEW.page := left(btrim(NEW.page), 120);
    NEW.slot := left(btrim(NEW.slot), 80);
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_public_write_rate_limit()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS zz_public_write_rate_limit ON public.store_reviews;
CREATE TRIGGER zz_public_write_rate_limit
  BEFORE INSERT ON public.store_reviews
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_public_write_rate_limit();

DROP TRIGGER IF EXISTS zz_public_write_rate_limit ON public.ad_events;
CREATE TRIGGER zz_public_write_rate_limit
  BEFORE INSERT ON public.ad_events
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_public_write_rate_limit();

-- The existing SECURITY DEFINER RPCs are intentional public analytics endpoints.
-- Keep their narrow table/column allowlists, and add per-IP/per-target throttling.
CREATE OR REPLACE FUNCTION public.bump_counter(
  p_table text,
  p_id uuid,
  p_type text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_column text;
  v_limit integer;
  v_target_valid boolean;
BEGIN
  v_column := CASE p_type
    WHEN 'view' THEN 'view_count'
    WHEN 'whatsapp' THEN 'whatsapp_clicks'
    WHEN 'phone' THEN 'phone_clicks'
  END;

  IF v_column IS NULL
     OR p_table NOT IN ('stores', 'items', 'repair_services', 'repair_shops', 'listings') THEN
    RETURN;
  END IF;

  -- Validate the target before allocating a per-target rate-limit bucket.
  EXECUTE format(
    'SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1 AND status = ''approved'')',
    p_table
  ) INTO v_target_valid USING p_id;

  IF NOT COALESCE(v_target_valid, false) THEN
    RETURN;
  END IF;

  v_limit := CASE WHEN p_type = 'view' THEN 30 ELSE 10 END;

  IF NOT private.consume_public_write_limit(
    'counter:' || p_table || ':' || p_type,
    p_id,
    v_limit,
    60
  ) THEN
    RETURN;
  END IF;

  EXECUTE format(
    'UPDATE public.%I SET %I = COALESCE(%I, 0) + 1 WHERE id = $1 AND status = ''approved''',
    p_table,
    v_column,
    v_column
  ) USING p_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_ad_click(p_ad_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  -- Reject unknown or inactive ads before allocating a rate-limit bucket.
  IF NOT EXISTS (SELECT 1 FROM public.ads WHERE id = p_ad_id AND is_active = true) THEN
    RETURN;
  END IF;

  IF NOT private.consume_public_write_limit('ad_click', p_ad_id, 10, 60) THEN
    RETURN;
  END IF;

  UPDATE public.ads
  SET clicks = COALESCE(clicks, 0) + 1
  WHERE id = p_ad_id AND is_active = true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_ad_impression(p_ad_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  -- Reject unknown or inactive ads before allocating a rate-limit bucket.
  IF NOT EXISTS (SELECT 1 FROM public.ads WHERE id = p_ad_id AND is_active = true) THEN
    RETURN;
  END IF;

  IF NOT private.consume_public_write_limit('ad_impression', p_ad_id, 40, 60) THEN
    RETURN;
  END IF;

  UPDATE public.ads
  SET impressions = COALESCE(impressions, 0) + 1
  WHERE id = p_ad_id AND is_active = true;
END;
$function$;


-- Prevent advertiser-owned UPDATE policies from allowing direct metric inflation.
-- The public RPCs above run as their trusted function owner and can still update
-- these counters; authenticated owners cannot write the metrics directly.
CREATE OR REPLACE FUNCTION public.guard_ad_analytics_metrics()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF current_user IN ('postgres', 'service_role') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.impressions IS DISTINCT FROM OLD.impressions
     OR NEW.clicks IS DISTINCT FROM OLD.clicks THEN
    RAISE EXCEPTION 'Advertisement metrics are maintained by the analytics service'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_ad_analytics_metrics() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aa_guard_ad_analytics_metrics ON public.ads;
CREATE TRIGGER aa_guard_ad_analytics_metrics
  BEFORE UPDATE ON public.ads
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_ad_analytics_metrics();


COMMIT;
