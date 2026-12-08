-- Read-only regression checks for secure paid-campaign delivery.
-- Run only after 20261208140000_secure_paid_campaign_delivery.sql.
-- This test intentionally creates no users, campaigns, bookings, or event rows.

BEGIN;

DO $checks$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ad_campaigns'
      AND policyname = 'ad_campaigns_public_read'
  ) THEN
    RAISE EXCEPTION 'Raw public campaign SELECT policy still exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ad_bookings'
      AND policyname = 'ad_bookings_public_read'
  ) THEN
    RAISE EXCEPTION 'Raw public booking SELECT policy still exists';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ad_events'
      AND policyname = 'ad_events_track'
  ) THEN
    RAISE EXCEPTION 'Direct public event INSERT policy still exists';
  END IF;

  IF has_table_privilege('anon', 'public.ad_events', 'INSERT')
     OR has_table_privilege('authenticated', 'public.ad_events', 'INSERT') THEN
    RAISE EXCEPTION 'Direct ad_events INSERT privilege remains granted';
  END IF;

  IF NOT has_function_privilege('anon', 'public.get_public_active_paid_banners(text,text)', 'EXECUTE')
     OR NOT has_function_privilege('anon', 'public.record_paid_ad_event(uuid,uuid,uuid,text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Public paid-ad RPC execution grants are missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'ad_events_event_key_uidx'
  ) THEN
    RAISE EXCEPTION 'Ad event idempotency index is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'banner_slots_page_slot_uidx'
  ) THEN
    RAISE EXCEPTION 'Unique banner inventory key index is missing';
  END IF;

  IF public.record_paid_ad_event(
    gen_random_uuid(),
    gen_random_uuid(),
    gen_random_uuid(),
    'impression',
    'not-a-real-page',
    'not-a-real-slot'
  ) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'An event for an unrelated booking was accepted';
  END IF;

  IF public.record_paid_ad_event(
    gen_random_uuid(),
    gen_random_uuid(),
    gen_random_uuid(),
    'unknown',
    'home',
    'top'
  ) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'An unsupported event type was accepted';
  END IF;
END;
$checks$;

ROLLBACK;
