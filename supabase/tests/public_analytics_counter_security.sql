-- Read-only assertions for the public analytics counter gateway.
-- Run after 20261208140200 and 20261208140300.
BEGIN;

DO $checks$
BEGIN
  IF NOT has_function_privilege(
    'service_role',
    'public.increment_public_analytics_counter(text,text,uuid,text)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'Trusted analytics gateway is not executable by service_role';
  END IF;

  IF has_function_privilege(
       'anon',
       'public.increment_public_analytics_counter(text,text,uuid,text)',
       'EXECUTE'
     )
     OR has_function_privilege(
       'authenticated',
       'public.increment_public_analytics_counter(text,text,uuid,text)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION 'Browser roles can execute the trusted analytics gateway directly';
  END IF;

  IF has_function_privilege('anon', 'public.increment_ad_click(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_ad_click(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.increment_ad_impression(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_ad_impression(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.increment_item_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_item_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.increment_listing_view(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_listing_view(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.increment_service_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_service_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.increment_shop_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_shop_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.increment_store_counter(uuid,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.increment_store_counter(uuid,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Legacy browser-executable analytics counter RPC remains';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'private'
      AND c.relname = 'commercial_ad_event_rate_buckets'
      AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'IP rate-limit bucket table is missing or RLS is disabled';
  END IF;
END;
$checks$;

ROLLBACK;
