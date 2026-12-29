-- Ensure client-supplied review status can never bypass admin moderation.
-- Store reviews are always created as pending; only the moderation workflow
-- may later approve or reject them.

BEGIN;

CREATE OR REPLACE FUNCTION private.force_store_review_pending()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
AS $function$
BEGIN
  NEW.status := 'pending';
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.force_store_review_pending()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aa_force_store_review_pending ON public.store_reviews;
CREATE TRIGGER aa_force_store_review_pending
  BEFORE INSERT ON public.store_reviews
  FOR EACH ROW
  EXECUTE FUNCTION private.force_store_review_pending();

COMMIT;
