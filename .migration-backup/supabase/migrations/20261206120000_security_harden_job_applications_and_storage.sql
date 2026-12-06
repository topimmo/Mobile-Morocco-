-- Security hardening: job application updates and Storage upload ownership.
-- Safe to apply repeatedly. Existing public image reads and owner deletes remain intact.

BEGIN;

-- Restrict application updates to the status column only. The updated_at trigger
-- remains responsible for timestamp maintenance.
REVOKE UPDATE ON TABLE public.job_applications FROM anon, authenticated;
REVOKE UPDATE (id, job_id, technician_id, cover_note, status, created_at, updated_at)
  ON TABLE public.job_applications FROM anon, authenticated;
GRANT UPDATE (status) ON TABLE public.job_applications TO authenticated;

-- A job owner may accept/reject only pending applications.
DROP POLICY IF EXISTS job_applications_creator_update ON public.job_applications;
CREATE POLICY job_applications_creator_update
  ON public.job_applications
  FOR UPDATE
  TO authenticated
  USING (
    status = 'pending'
    AND EXISTS (
      SELECT 1
      FROM public.job_listings j
      WHERE j.id = job_applications.job_id
        AND j.creator_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    status IN ('accepted', 'rejected')
    AND EXISTS (
      SELECT 1
      FROM public.job_listings j
      WHERE j.id = job_applications.job_id
        AND j.creator_id = (SELECT auth.uid())
    )
  );

-- A technician may withdraw their own pending application, and nothing else.
DROP POLICY IF EXISTS job_applications_withdraw_own ON public.job_applications;
CREATE POLICY job_applications_withdraw_own
  ON public.job_applications
  FOR UPDATE
  TO authenticated
  USING (
    technician_id = (SELECT auth.uid())
    AND status = 'pending'
  )
  WITH CHECK (
    technician_id = (SELECT auth.uid())
    AND status = 'withdrawn'
  );

-- This helper is used by authenticated RLS policies; anonymous callers do not need it.
REVOKE EXECUTE ON FUNCTION public.owns_store(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_store(uuid) TO authenticated;

-- Verify that item image uploads belong to an item in a store owned by the caller.
CREATE OR REPLACE FUNCTION public.owns_item(target_item_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.items i
    JOIN public.stores s ON s.id = i.store_id
    WHERE i.id = target_item_id
      AND s.user_id = (SELECT auth.uid())
  );
$function$;

REVOKE EXECUTE ON FUNCTION public.owns_item(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_item(uuid) TO authenticated;

-- Use owner_id (owner is deprecated in Supabase Storage).
DROP POLICY IF EXISTS "owners delete item images" ON storage.objects;
CREATE POLICY "owners delete item images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'item-images' AND owner_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "owners update item images" ON storage.objects;
CREATE POLICY "owners update item images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'item-images' AND owner_id = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'item-images' AND owner_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "owners delete store images" ON storage.objects;
CREATE POLICY "owners delete store images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'store-images' AND owner_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "owners update store images" ON storage.objects;
CREATE POLICY "owners update store images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'store-images' AND owner_id = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'store-images' AND owner_id = (SELECT auth.uid())::text);

-- New objects must live beneath the authenticated uploader's own first path
-- segment. The owner check is also enforced by Storage's owner metadata.
-- Public SELECT policies are intentionally preserved for public image buckets.
DROP POLICY IF EXISTS "signed-in users upload item images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_item_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own item images" ON storage.objects;
CREATE POLICY "authenticated users upload own item images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}

COMMIT;

    AND public.owns_item(((storage.foldername(name))[2])::uuid)
  );

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner = (SELECT auth.uid())
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

COMMIT;

    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

COMMIT;

    AND public.owns_item(((storage.foldername(name))[2])::uuid)
  );

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner = (SELECT auth.uid())
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

COMMIT;
