-- Ensure store and repair-shop photos can only be published through media-review.
-- Service-role uploads/inserts from the review Edge Function remain supported.

BEGIN;

DROP POLICY IF EXISTS "owner_insert_store_images" ON public.store_images;
DROP POLICY IF EXISTS "owner_insert_shop_images" ON public.shop_images;

-- Direct uploads to the public store-images bucket would bypass media-review.
DROP POLICY IF EXISTS "authenticated users upload own store images" ON storage.objects;
DROP POLICY IF EXISTS "auth_insert_store_images" ON storage.objects;
DROP POLICY IF EXISTS "signed-in users upload store images" ON storage.objects;

COMMIT;
