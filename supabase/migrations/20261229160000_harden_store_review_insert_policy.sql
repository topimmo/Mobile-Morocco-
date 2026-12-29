-- Reconcile the tracked migration chain with the live store-review policy.
-- New client submissions must be authenticated, pending, and have a bounded name.

BEGIN;

DROP POLICY IF EXISTS "Anyone can submit a review" ON public.store_reviews;
DROP POLICY IF EXISTS "Authenticated users can submit reviews" ON public.store_reviews;
DROP POLICY IF EXISTS "authenticated_insert_reviews" ON public.store_reviews;
DROP POLICY IF EXISTS "store_reviews_auth_insert" ON public.store_reviews;

CREATE POLICY "store_reviews_auth_insert" ON public.store_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND status = 'pending'
    AND length(btrim(COALESCE(reviewer_name, ''))) BETWEEN 2 AND 100
  );

COMMIT;
