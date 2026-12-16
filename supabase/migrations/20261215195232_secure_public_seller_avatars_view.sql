-- Expose only moderated seller avatar images and make the view obey underlying RLS.
-- The public projection reads store_images, whose anon SELECT policy is limited to approved stores.
BEGIN;

CREATE OR REPLACE VIEW public.public_seller_avatars
WITH (security_invoker = true)
AS
SELECT DISTINCT ON (s.id)
  s.id AS store_id,
  si.image_url AS avatar_url
FROM public.stores s
JOIN public.store_images si ON si.store_id = s.id
WHERE s.status = 'approved'
  AND si.alt_text_ar = 'صورة الملف الشخصي'
  AND si.image_url IS NOT NULL
ORDER BY s.id, si.is_cover DESC, si.sort_order ASC, si.created_at DESC;

COMMIT;
