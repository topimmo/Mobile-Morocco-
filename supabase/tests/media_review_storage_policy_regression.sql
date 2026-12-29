-- Regression checks for the directory-photo moderation boundary.
-- Run after 20261229140000_require_media_review_for_directory_photos.sql.

BEGIN;

DO $directory_photo_policy_checks$
DECLARE
  v_policy_count integer;
BEGIN
  SELECT count(*) INTO v_policy_count
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('store_images', 'shop_images')
    AND cmd IN ('INSERT', 'ALL')
    AND (
      'authenticated' = ANY(roles)
      OR 'anon' = ANY(roles)
      OR 'public' = ANY(roles)
    );

  IF v_policy_count > 0 THEN
    RAISE EXCEPTION
      'Direct authenticated INSERT policies remain on store_images/shop_images (% found)',
      v_policy_count;
  END IF;

  SELECT count(*) INTO v_policy_count
  FROM pg_policies
  WHERE schemaname = 'storage'
    AND tablename = 'objects'
    AND cmd IN ('INSERT', 'ALL')
    AND COALESCE(with_check, qual) ILIKE '%store-images%';

  IF v_policy_count > 0 THEN
    RAISE EXCEPTION
      'Direct authenticated Storage INSERT policies remain for store-images (% found)',
      v_policy_count;
  END IF;
END;
$directory_photo_policy_checks$;

ROLLBACK;
