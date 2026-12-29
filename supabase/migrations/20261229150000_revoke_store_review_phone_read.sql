-- The original column-level revoke predates the current store_reviews table
-- grants. Re-apply it after the table's later creation/grant migrations.
-- Public review fields remain readable under the existing RLS policy.

BEGIN;

REVOKE SELECT (reviewer_phone)
  ON public.store_reviews
  FROM PUBLIC, anon, authenticated;

COMMIT;
