-- Read-only checks for paid-campaign delivery after both security migrations.
-- Run after 20261208140000_secure_paid_campaign_delivery.sql and 20261208140100_secure_paid_ad_event_ingestion.sql.
-- No campaign, booking, event, or storage object is created.
BEGIN;

SELECT 1 / (CASE WHEN EXISTS (   SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace   WHERE n.nspname = 'public' AND c.relname = 'paid_banner_delivery' AND c.relrowsecurity ) THEN 1 ELSE 1/0 END;  SELECT CASE WHEN has_table_privilege('anon', 'public.paid_banner_delivery', 'SELECT')   AND NOT has_table_privilege('anon', 'public.ad_campaigns', 'SELECT')   AND NOT has_table_privilege('anon', 'public.ad_bookings', 'SELECT')   AND NOT has_table_privilege('anon', 'public.banner_slots', 'SELECT') THEN 1 ELSE 0 END);

-- Browser roles must have neither table-level nor inherited column-level event INSERT.
SELECT 1 / (CASE WHEN NOT has_table_privilege('anon', 'public.ad_events', 'INSERT')   AND NOT has_table_privilege('authenticated', 'public.ad_events', 'INSERT')   AND NOT has_column_privilege('anon', 'public.ad_events', 'event_key', 'INSERT')   AND NOT has_column_privilege('anon', 'public.ad_events', 'campaign_id', 'INSERT')   AND NOT has_column_privilege('anon', 'public.ad_events', 'booking_id', 'INSERT')   AND NOT has_column_privilege('anon', 'public.ad_events', 'event_type', 'INSERT')   AND NOT has_column_privilege('anon', 'public.ad_events', 'page', 'INSERT')   AND NOT has_column_privilege('anon', 'public.ad_events', 'slot', 'INSERT')   AND NOT has_column_privilege('authenticated', 'public.ad_events', 'event_key', 'INSERT') THEN 1 ELSE 0 END);

-- Only the trusted Edge service role receives the required event insert columns.
SELECT 1 / (CASE WHEN has_column_privilege('service_role', 'public.ad_events', 'event_key', 'INSERT')   AND has_column_privilege('service_role', 'public.ad_events', 'validated_at', 'INSERT')   AND has_column_privilege('service_role', 'public.ad_events', 'event_source', 'INSERT') THEN 1 ELSE 0 END);

-- The old browser INSERT policy is removed.
SELECT 1 / (CASE WHEN NOT EXISTS (   SELECT 1 FROM pg_policies WHERE schemaname = 'public'     AND tablename = 'ad_events' AND policyname = 'ad_events_track' ) THEN 1 ELSE 1/0 END;  -- Token issuance RPC is service-role only. SELECT CASE WHEN NOT has_function_privilege('anon', 'public.allow_commercial_ad_event_issue(text,text,text)', 'EXECUTE')   AND NOT has_function_privilege('authenticated', 'public.allow_commercial_ad_event_issue(text,text,text)', 'EXECUTE')   AND has_function_privilege('service_role', 'public.allow_commercial_ad_event_issue(text,text,text)', 'EXECUTE')   AND NOT has_function_privilege('anon', 'private.consume_commercial_ad_event_rate_bucket(text,text,integer,timestamptz)', 'EXECUTE') THEN 1 ELSE 0 END);

SELECT 1 / (CASE WHEN EXISTS (   SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace   WHERE n.nspname = 'private' AND c.relname = 'commercial_ad_event_rate_buckets' AND c.relrowsecurity ) THEN 1 ELSE 1/0 END;  SELECT CASE WHEN (   SELECT data_type FROM information_schema.columns   WHERE table_schema = 'public' AND table_name = 'ad_events' AND column_name = 'event_key' ) = 'text' THEN 1 ELSE 1/0 END;  SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'ad_events_event_key_uidx')   AND EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'banner_slots_page_slot_uidx')   AND EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'ad_bookings_campaign_uidx') THEN 1 ELSE 0 END);

SELECT 1 / (CASE WHEN EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'ad-payment-proofs' AND public = false)   AND EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'ad-creatives' AND public = true) THEN 1 ELSE 0 END);

ROLLBACK;
