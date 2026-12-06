-- Read-only verification queries for the security-hardening migration.
-- Run after applying the migration in a staging environment.

SELECT
  has_column_privilege('anon', 'public.job_applications', 'status', 'UPDATE') AS anon_can_update_status,
  has_column_privilege('authenticated', 'public.job_applications', 'status', 'UPDATE') AS authenticated_can_update_status,
  has_column_privilege('authenticated', 'public.job_applications', 'cover_note', 'UPDATE') AS authenticated_can_update_cover_note,
  has_column_privilege('authenticated', 'public.job_applications', 'technician_id', 'UPDATE') AS authenticated_can_change_technician,
  has_column_privilege('authenticated', 'public.job_applications', 'job_id', 'UPDATE') AS authenticated_can_change_job;

SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE (schemaname = 'public' AND tablename = 'job_applications')
   OR (schemaname = 'storage' AND tablename = 'objects'
       AND policyname IN ('authenticated users upload own item images',
                          'authenticated users upload own store images'))
ORDER BY schemaname, tablename, policyname;
