-- Keep public review fields readable while excluding reviewer phone numbers.
-- Table-level SELECT grants override column-level revokes, so remove the broad
-- grants and explicitly grant only the fields used by public review views.

BEGIN;

REVOKE SELECT ON TABLE public.store_reviews
  FROM PUBLIC, anon, authenticated;

REVOKE SELECT (reviewer_phone)
  ON public.store_reviews
  FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id,
  store_id,
  reviewer_name,
  rating,
  comment,
  status,
  created_at
) ON public.store_reviews TO anon, authenticated;

COMMIT;
