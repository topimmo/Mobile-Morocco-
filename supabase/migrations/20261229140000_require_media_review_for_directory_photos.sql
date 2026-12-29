-- Keep the existing initial-store moderation path, while removing direct
-- repair-shop image registration. Approved-store photo updates must use
-- media-review; initial photos may accompany a pending store submission.

BEGIN;

DROP POLICY IF EXISTS "owner_insert_store_images" ON public.store_images;
DROP POLICY IF EXISTS "store_images_owner_insert_pending_only" ON public.store_images;
CREATE POLICY "store_images_owner_insert_pending_only" ON public.store_images
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.stores s
      WHERE s.id = store_images.store_id
        AND s.user_id = (SELECT auth.uid())
        AND s.status IN ('pending', 'draft', 'rejected')
    )
  );

DROP POLICY IF EXISTS "owner_insert_shop_images" ON public.shop_images;

-- Direct uploads to the public store-images bucket would bypass media-review.
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;

COMMIT;
