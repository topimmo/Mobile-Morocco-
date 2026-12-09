-- Introduce a trusted, IP-rate-limited gateway for public analytics counters.
-- Keep legacy RPC grants temporarily for a zero-downtime client rollout.
BEGIN;

CREATE OR REPLACE FUNCTION public.increment_public_analytics_counter(
  p_ip_hash text,
  p_table text,
  p_id uuid,
  p_counter_type text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_column text;
  v_limit integer;
  v_target_limit integer;
  v_target_scope text;
  v_exists boolean := false;
  v_rows integer := 0;
  v_bucket timestamptz := date_trunc('minute', clock_timestamp());
BEGIN
  IF p_ip_hash IS NULL
     OR length(p_ip_hash) <> 64
     OR p_ip_hash ~ '[^0-9a-f]'
     OR p_id IS NULL
     OR p_table IS NULL
     OR p_counter_type IS NULL THEN
    RETURN false;
  END IF;

  IF p_table = 'ads' THEN
    CASE p_counter_type
      WHEN 'click' THEN v_column := 'clicks'; v_limit := 20; v_target_limit := 10; v_target_scope := 'ad_click';
      WHEN 'impression' THEN v_column := 'impressions'; v_limit := 80; v_target_limit := 40; v_target_scope := 'ad_impression';
      ELSE RETURN false;
    END CASE;
  ELSIF p_table IN ('items', 'listings', 'repair_services', 'repair_shops', 'stores') THEN
    CASE p_counter_type
      WHEN 'view' THEN v_column := 'view_count'; v_limit := 120; v_target_limit := 30; v_target_scope := 'counter:' || p_table || ':view';
      WHEN 'phone' THEN v_column := 'phone_clicks'; v_limit := 30; v_target_limit := 10; v_target_scope := 'counter:' || p_table || ':phone';
      WHEN 'whatsapp' THEN v_column := 'whatsapp_clicks'; v_limit := 30; v_target_limit := 10; v_target_scope := 'counter:' || p_table || ':whatsapp';
      ELSE RETURN false;
    END CASE;
  ELSE
    RETURN false;
  END IF;

  -- Validate the target before allocating any rate-limit buckets.
  IF p_table = 'ads' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.ads
      WHERE id = p_id
        AND is_active = true
        AND start_date <= now()
        AND end_date >= now()
    ) INTO v_exists;
  ELSE
    EXECUTE format(
      'SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1 AND status = ''approved'')',
      p_table
    ) INTO v_exists USING p_id;
  END IF;

  IF NOT COALESCE(v_exists, false) THEN
    RETURN false;
  END IF;

  IF NOT private.consume_commercial_ad_event_rate_bucket(
    p_ip_hash, 'analytics:global', 1200, v_bucket
  ) THEN
    RETURN false;
  END IF;

  IF NOT private.consume_commercial_ad_event_rate_bucket(
    p_ip_hash,
    'analytics:' || p_table || ':' || p_id::text || ':' || p_counter_type,
    v_limit,
    v_bucket
  ) THEN
    RETURN false;
  END IF;

  -- Preserve the existing global per-target threshold as a second fraud-control layer.
  IF NOT private.consume_public_write_limit(v_target_scope, p_id, v_target_limit, 60) THEN
    RETURN false;
  END IF;

  IF p_table = 'ads' THEN
    EXECUTE format(
      'UPDATE public.%I SET %I = COALESCE(%I, 0) + 1
       WHERE id = $1 AND is_active = true AND start_date <= now() AND end_date >= now()',
      p_table, v_column, v_column
    ) USING p_id;
  ELSE
    EXECUTE format(
      'UPDATE public.%I SET %I = COALESCE(%I, 0) + 1
       WHERE id = $1 AND status = ''approved''',
      p_table, v_column, v_column
    ) USING p_id;
  END IF;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.increment_public_analytics_counter(text, text, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_public_analytics_counter(text, text, uuid, text)
  TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
