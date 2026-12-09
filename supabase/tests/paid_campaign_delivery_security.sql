-- Read-only checks for paid-campaign delivery after both security migrations.
-- Run after 20261208140000_secure_paid_campaign_delivery.sql and 20261208140100_secure_paid_ad_event_ingestion.sql.
-- This test creates no campaign, booking, event, or storage object.

BEGIN;

DO $checks$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'paid_banner_delivery'
      AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Paid banner delivery table is missing or RLS is disabled';
  END IF;

  IF NOT has_table_privilege('anon', 'public.paid_banner_delivery', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous delivery read grant is missing';
  END IF;

  IF has_table_privilege('anon', 'public.ad_campaigns', 'SELECT')
     OR has_table_privilege('anon', 'public.ad_bookings', 'SELECT')
     OR has_table_privilege('anon', 'public.banner_slots', 'SELECT') THEN
    RAISE EXCEPTION 'Anonymous raw-table read access remains';
  END IF;

  IF has_table_privilege('anon', 'public.ad_events', 'INSERT')
     OR has_table_privilege('authenticated', 'public.ad_events', 'INSERT') THEN
    RAISE EXCEPTION 'Whole-table event INSERT remains granted';
  END IF;

  IF has_column_privilege('anon', 'public.ad_events', 'event_key', 'INSERT')
     OR has_column_privilege('anon', 'public.ad_events', 'campaign_id', 'INSERT')
     OR has_column_privilege('anon', 'public.ad_events', 'booking_id', 'INSERT')
     OR has_column_privilege('anon', 'public.ad_events', 'event_type', 'INSERT')
     OR has_column_privilege('anon', 'public.ad_events', 'page', 'INSERT')
     OR has_column_privilege('anon', 'public.ad_events', 'slot', 'INSERT')
     OR has_column_privilege('authenticated', 'public.ad_events', 'event_key', 'INSERT') THEN
    RAISE EXCEPTION 'Browser event column-level INSERT privileges remain';
  END IF;

  IF NOT has_column_privilege('service_role', 'public.ad_events', 'event_key', 'INSERT')
     OR NOT has_column_privilege('service_role', 'public.ad_events', 'validated_at', 'INSERT')
     OR NOT has_column_privilege('service_role', 'public.ad_events', 'event_source', 'INSERT') THEN
    RAISE EXCEPTION 'Trusted service-role event INSERT grants are missing';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('ad_campaigns', 'ad_bookings')
      AND policyname IN ('ad_campaigns_public_read', 'ad_bookings_public_read')
  ) THEN
    RAISE EXCEPTION 'Legacy public raw campaign/booking policies still exist';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ad_events'
      AND policyname = 'ad_events_track'
  ) THEN
    RAISE EXCEPTION 'Legacy browser event INSERT policy remains';
  END IF;

  IF has_function_privilege('anon', 'public.allow_commercial_ad_event_issue(text,text,text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.allow_commercial_ad_event_issue(text,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.allow_commercial_ad_event_issue(text,text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'private.consume_commercial_ad_event_rate_bucket(text,text,integer,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Commercial event rate-limit function grants are incorrect';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'private'
      AND c.relname = 'commercial_ad_event_rate_buckets'
      AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Rate-limit bucket table is missing or RLS is disabled';
  END IF;

  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'ad_events' AND column_name = 'event_key') <> 'text' THEN
    RAISE EXCEPTION 'Event key must be text for SHA-256 token fingerprints';
  END IF;

  IF has_function_privilege('anon', 'private.sync_paid_banner_delivery(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'private.validate_paid_booking_inventory()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'private.audit_paid_campaign_changes()', 'EXECUTE')
     OR has_function_privilege('anon', 'private.enforce_campaign_status()', 'EXECUTE')
     OR has_function_privilege('anon', 'private.enforce_moderation_status()', 'EXECUTE')
     OR has_function_privilege('anon', 'private.audit_paid_inventory_changes()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Private trigger worker functions are exposed to API roles';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_proc p ON p.oid = t.tgfoid
    JOIN pg_namespace fn ON fn.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'ad_campaigns'
      AND t.tgname = 'enforce_campaign_status'
      AND fn.nspname = 'private'
      AND p.proname = 'enforce_campaign_status'
      AND NOT t.tgisinternal
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_proc p ON p.oid = t.tgfoid
    JOIN pg_namespace fn ON fn.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND c.relname = 'ad_bookings'
      AND t.tgname = 'enforce_moderation_status'
      AND fn.nspname = 'private'
      AND p.proname = 'enforce_moderation_status'
      AND NOT t.tgisinternal
  ) THEN
    RAISE EXCEPTION 'Campaign/booking guard triggers are not bound to private functions';
  END IF;

  IF to_regprocedure('public.enforce_campaign_status()') IS NOT NULL
     OR to_regprocedure('public.enforce_moderation_status()') IS NOT NULL THEN
    RAISE EXCEPTION 'Legacy public trigger functions were not removed';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'ad_events_event_key_uidx'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'banner_slots_page_slot_uidx'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'ad_bookings_campaign_uidx'
  ) THEN
    RAISE EXCEPTION 'Paid campaign uniqueness/idempotency indexes are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'ad-payment-proofs' AND public = false
  ) THEN
    RAISE EXCEPTION 'Private payment evidence bucket is missing or public';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'ad-creatives' AND public = true
  ) THEN
    RAISE EXCEPTION 'Public creative delivery bucket is missing';
  END IF;
END;
$checks$;

ROLLBACK;
