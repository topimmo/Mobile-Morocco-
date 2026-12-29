-- Regression checks for the directory-photo moderation boundary.
-- Run after 20261229140000_require_media_review_for_directory_photos.sql.

BEGIN;

DO $directory_photo_policy_checks$
DECLARE
  v_policy_check text;
BEGIN
  SELECT with_check INTO v_policy_check
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename = 'store_images'
    AND policyname = 'store_images_owner_insert_pending_only'
    AND cmd = 'INSERT'
    AND roles = ARRAY['authenticated']::name[];

  IF v_policy_check IS NULL
     OR v_policy_check NOT ILIKE '%user_id%'
     OR v_policy_check NOT ILIKE '%auth.uid%'
     OR v_policy_check NOT ILIKE '%pending%'
     OR v_policy_check NOT ILIKE '%draft%'
     OR v_policy_check NOT ILIKE '%rejected%' THEN
    RAISE EXCEPTION
      'Initial store photo INSERT must be restricted to the owner while the store is pending/draft/rejected';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_images'
      AND cmd IN ('INSERT', 'ALL')
      AND policyname <> 'store_images_owner_insert_pending_only'
      AND (
        'authenticated' = ANY(roles)
        OR 'anon' = ANY(roles)
        OR 'public' = ANY(roles)
      )
  ) THEN
    RAISE EXCEPTION 'Additional permissive INSERT policies remain on store_images';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'shop_images'
      AND cmd IN ('INSERT', 'ALL')
      AND (
        'authenticated' = ANY(roles)
        OR 'anon' = ANY(roles)
        OR 'public' = ANY(roles)
      )
  ) THEN
    RAISE EXCEPTION 'Direct client INSERT policies remain on shop_images';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND cmd IN ('INSERT', 'ALL')
      AND COALESCE(with_check, qual) ILIKE '%store-images%'
  ) THEN
    RAISE EXCEPTION 'Direct Storage INSERT policies remain for store-images';
  END IF;
END;
$directory_photo_policy_checks$;

ROLLBACK;
