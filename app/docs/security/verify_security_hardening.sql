-- Read-only verification queries for security hardening.
-- These queries do not alter application data.

SELECT
  has_table_privilege('anon', 'public.job_applications', 'UPDATE') AS anon_can_update_applications,
  has_table_privilege('authenticated', 'public.job_applications', 'UPDATE') AS authenticated_has_update_for_admin_policy,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.job_applications'::regclass AND tgname = 'aa_guard_job_application_update' AND NOT tgisinternal) AS application_guard_trigger_exists;

SELECT
  has_function_privilege('anon', 'public.owns_store(uuid)', 'EXECUTE') AS anon_can_execute_owns_store,
  has_function_privilege('authenticated', 'public.owns_store(uuid)', 'EXECUTE') AS authenticated_can_execute_owns_store;

SELECT
  has_schema_privilege('anon', 'private', 'USAGE') AS anon_can_use_private_schema,
  has_function_privilege('anon', 'private.consume_public_write_limit(text,uuid,integer,integer)', 'EXECUTE') AS anon_can_execute_rate_limiter,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.store_reviews'::regclass AND tgname = 'zz_public_write_rate_limit') AS review_rate_limit_trigger_exists,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.ad_events'::regclass AND tgname = 'zz_public_write_rate_limit') AS ad_event_rate_limit_trigger_exists,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.ads'::regclass AND tgname = 'aa_guard_ad_analytics_metrics') AS ad_metric_guard_trigger_exists;

SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE (schemaname = 'public' AND tablename = 'job_applications')
   OR (schemaname = 'storage' AND tablename = 'objects' AND policyname IN (
     'authenticated users upload own item images', 'authenticated users upload own store images',
     'owners delete item images', 'owners update item images',
     'owners delete store images', 'owners update store images',
     'item images are public', 'store images are public'
   ))
ORDER BY schemaname, tablename, policyname;