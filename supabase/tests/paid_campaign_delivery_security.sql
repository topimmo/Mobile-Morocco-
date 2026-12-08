-- Read-only checks for paid-campaign delivery after both security migrations.
-- Run after 20261208140000_secure_paid_campaign_delivery.sql and 20261208140100_secure_paid_ad_event_ingestion.sql.
-- No campaign, booking, event, or storage object is created.
BEGIN;

DO '
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = ''public'' AND c.relname = ''paid_banner_delivery'' AND c.relrowsecurity
  ) THEN RAISE EXCEPTION ''Paid delivery table missing or RLS disabled''; END IF;

  IF NOT has_table_privilege(''anon'', ''public.paid_banner_delivery'', ''SELECT'')
     OR has_table_privilege(''anon'', ''public.ad_campaigns'', ''SELECT'')
     OR has_table_privilege(''anon'', ''public.ad_bookings'', ''SELECT'')
     OR has_table_privilege(''anon'', ''public.banner_slots'', ''SELECT'') THEN
    RAISE EXCEPTION ''Unexpected anonymous table privileges'';
  END IF;

  IF has_table_privilege(''anon'', ''public.ad_events'', ''INSERT'')
     OR has_table_privilege(''authenticated'', ''public.ad_events'', ''INSERT'')
     OR has_column_privilege(''anon'', ''public.ad_events'', ''event_key'', ''INSERT'')
     OR has_column_privilege(''anon'', ''public.ad_events'', ''campaign_id'', ''INSERT'')
     OR has_column_privilege(''anon'', ''public.ad_events'', ''booking_id'', ''INSERT'')
     OR has_column_privilege(''anon'', ''public.ad_events'', ''event_type'', ''INSERT'')
     OR has_column_privilege(''anon'', ''public.ad_events'', ''page'', ''INSERT'')
     OR has_column_privilege(''anon'', ''public.ad_events'', ''slot'', ''INSERT'')
     OR has_column_privilege(''authenticated'', ''public.ad_events'', ''event_key'', ''INSERT'') THEN
    RAISE EXCEPTION ''Browser event INSERT privileges remain'';
  END IF;

  IF NOT has_column_privilege(''service_role'', ''public.ad_events'', ''event_key'', ''INSERT'')
     OR NOT has_column_privilege(''service_role'', ''public.ad_events'', ''validated_at'', ''INSERT'')
     OR NOT has_column_privilege(''service_role'', ''public.ad_events'', ''event_source'', ''INSERT'') THEN
    RAISE EXCEPTION ''Service role event INSERT privileges are missing'';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = ''public'' AND tablename = ''ad_events'' AND policyname = ''ad_events_track'') THEN
    RAISE EXCEPTION ''Legacy browser event INSERT policy remains'';
  END IF;

  IF has_function_privilege(''anon'', ''public.allow_commercial_ad_event_issue(text,text,text)'', ''EXECUTE'')
     OR has_function_privilege(''authenticated'', ''public.allow_commercial_ad_event_issue(text,text,text)'', ''EXECUTE'')
     OR NOT has_function_privilege(''service_role'', ''public.allow_commercial_ad_event_issue(text,text,text)'', ''EXECUTE'')
     OR has_function_privilege(''anon'', ''private.consume_commercial_ad_event_rate_bucket(text,text,integer,timestamptz)'', ''EXECUTE'') THEN
    RAISE EXCEPTION ''Commercial event rate-limit function grants are incorrect'';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = ''private'' AND c.relname = ''commercial_ad_event_rate_buckets'' AND c.relrowsecurity
  ) THEN RAISE EXCEPTION ''Rate-limit bucket table missing or RLS disabled''; END IF;

  IF (SELECT data_type FROM information_schema.columns WHERE table_schema = ''public'' AND table_name = ''ad_events'' AND column_name = ''event_key'') <> ''text'' THEN
    RAISE EXCEPTION ''Event key must be text for SHA-256 token fingerprints'';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = ''public'' AND indexname = ''ad_events_event_key_uidx'')
     OR NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = ''public'' AND indexname = ''banner_slots_page_slot_uidx'')
     OR NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = ''public'' AND indexname = ''ad_bookings_campaign_uidx'') THEN
    RAISE EXCEPTION ''Paid campaign uniqueness indexes are missing'';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = ''ad-payment-proofs'' AND public = false)
     OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = ''ad-creatives'' AND public = true) THEN
    RAISE EXCEPTION ''Creative/payment storage bucket configuration is incorrect'';
  END IF;
END;
';

ROLLBACK;
