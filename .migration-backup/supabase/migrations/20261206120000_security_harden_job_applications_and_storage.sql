-- Security hardening: job application updates and Storage upload ownership.
-- Safe to apply repeatedly. Existing public image reads are preserved.

BEGIN;

-- Keep the existing admin ALL policy functional. Non-admin immutability is
-- enforced by a row trigger as table-level UPDATE grants cannot be scoped by RLS.
REVOKE UPDATE ON TABLE public.job_applications FROM PUBLIC, anon, authenticated;
GRANT UPDATE ON TABLE public.job_applications TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_job_application_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_is_admin boolean;
  v_is_job_owner boolean;
BEGIN
  -- Trusted server-side operations retain their existing administrative behavior.
  IF COALESCE(auth.jwt()->>'role', '') = 'service_role' OR current_user IN ('postgres', 'service_role') THEN
    RETURN NEW;
  END IF;

  v_is_admin := public.is_admin();
  IF v_is_admin THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.job_id IS DISTINCT FROM OLD.job_id
     OR NEW.technician_id IS DISTINCT FROM OLD.technician_id
     OR NEW.cover_note IS DISTINCT FROM OLD.cover_note
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Application identity and content fields cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.job_listings j
    WHERE j.id = OLD.job_id
      AND j.creator_id = (SELECT auth.uid())
  ) INTO v_is_job_owner;

  IF v_is_job_owner
     AND OLD.status = 'pending'
     AND NEW.status IN ('accepted', 'rejected') THEN
    RETURN NEW;
  END IF;

  IF OLD.technician_id = (SELECT auth.uid())
     AND OLD.status = 'pending'
     AND NEW.status = 'withdrawn' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'You are not allowed to change this application'
    USING ERRCODE = '42501';
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_job_application_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aa_guard_job_application_update ON public.job_applications;
CREATE TRIGGER aa_guard_job_application_update
  BEFORE UPDATE ON public.job_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_job_application_update();

DROP POLICY IF EXISTS job_applications_creator_update ON public.job_applications;
CREATE POLICY job_applications_creator_update
  ON public.job_applications FOR UPDATE TO authenticated
  USING (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.job_listings j
      WHERE j.id = job_applications.job_id
        AND j.creator_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    status IN ('accepted', 'rejected')
    AND EXISTS (
      SELECT 1 FROM public.job_listings j
      WHERE j.id = job_applications.job_id
        AND j.creator_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS job_applications_withdraw_own ON public.job_applications;
CREATE POLICY job_applications_withdraw_own
  ON public.job_applications FOR UPDATE TO authenticated
  USING (
    technician_id = (SELECT auth.uid())
    AND status = 'pending'
  )
  WITH CHECK (
    technician_id = (SELECT auth.uid())
    AND status = 'withdrawn'
  );

-- RLS helper functions are executable only by signed-in users.
REVOKE EXECUTE ON FUNCTION public.owns_store(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_store(uuid) TO authenticated;

-- Supabase Storage's owner column is deprecated; use owner_id.
DROP POLICY IF EXISTS "owners delete item images" ON storage.objects;
CREATE POLICY "owners delete item images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'item-images'
    AND (owner_id = (SELECT auth.uid())::text OR (owner_id IS NULL AND owner = (SELECT auth.uid())))
  );

DROP POLICY IF EXISTS "owners update item images" ON storage.objects;
CREATE POLICY "owners update item images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'item-images'
    AND (owner_id = (SELECT auth.uid())::text OR (owner_id IS NULL AND owner = (SELECT auth.uid())))
  )
  WITH CHECK (
    bucket_id = 'item-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "owners delete store images" ON storage.objects;
CREATE POLICY "owners delete store images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'store-images'
    AND (owner_id = (SELECT auth.uid())::text OR (owner_id IS NULL AND owner = (SELECT auth.uid())))
  );

DROP POLICY IF EXISTS "owners update store images" ON storage.objects;
CREATE POLICY "owners update store images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'store-images'
    AND (owner_id = (SELECT auth.uid())::text OR (owner_id IS NULL AND owner = (SELECT auth.uid())))
  )
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12} must be under the uploader's UUID and an owned record UUID.
DROP POLICY IF EXISTS "signed-in users upload item images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_item_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own item images" ON storage.objects;
CREATE POLICY "authenticated users upload own item images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

COMMIT;

    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

-- Each uploaded image must be under the uploader's UUID and an owned record UUID.
DROP POLICY IF EXISTS "signed-in users upload item images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_item_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own item images" ON storage.objects;
CREATE POLICY "authenticated users upload own item images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

COMMIT;

    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

-- Each uploaded image must be under the uploader's UUID and an owned record UUID.
DROP POLICY IF EXISTS "signed-in users upload item images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_item_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own item images" ON storage.objects;
CREATE POLICY "authenticated users upload own item images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

COMMIT;

    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

-- Each uploaded image must be under the uploader's UUID and an owned record UUID.
DROP POLICY IF EXISTS "signed-in users upload item images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_item_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own item images" ON storage.objects;
CREATE POLICY "authenticated users upload own item images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'item-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
CREATE POLICY "authenticated users upload own store images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'store-images'
    AND owner_id = (SELECT auth.uid())::text
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.owns_store(((storage.foldername(name))[2])::uuid)
  );

COMMIT;
