-- Harden public feedback submissions without changing the public feedback form.
-- The shared private rate limiter already exists and is also used by analytics.
BEGIN;

CREATE OR REPLACE FUNCTION private.enforce_user_feedback_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private, auth, extensions, pg_temp
AS $function$
BEGIN
  IF COALESCE(auth.jwt()->>'role', '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NOT private.consume_public_write_limit(
    'user_feedback',
    '00000000-0000-0000-0000-000000000000'::uuid,
    5,
    3600
  ) THEN
    RAISE EXCEPTION 'Too many feedback submissions. Please try again later.'
      USING ERRCODE = 'P0001';
  END IF;

  NEW.user_id := auth.uid();
  NEW.status := 'new';
  NEW.created_at := now();
  NEW.updated_at := now();

  NEW.category := btrim(NEW.category);
  NEW.message := left(btrim(NEW.message), 3000);
  IF NEW.message IS NULL OR char_length(NEW.message) < 10 THEN
    RAISE EXCEPTION 'Feedback message must contain at least 10 characters'
      USING ERRCODE = '22023';
  END IF;

  NEW.email := NULLIF(lower(btrim(NEW.email)), '');
  IF NEW.email IS NOT NULL AND (
    char_length(NEW.email) > 254
    OR NEW.email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ) THEN
    RAISE EXCEPTION 'Feedback email address is invalid'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.page_url IS NOT NULL AND NEW.page_url !~* '^https?://(www[.])?mobilemorocco[.]com([/:?#]|$)' THEN
    NEW.page_url := NULL;
  ELSIF NEW.page_url IS NOT NULL THEN
    NEW.page_url := left(btrim(NEW.page_url), 2048);
  END IF;

  NEW.screenshot_url := NULL;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.enforce_user_feedback_rate_limit()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS aa_user_feedback_rate_limit ON public.user_feedback;
CREATE TRIGGER aa_user_feedback_rate_limit
  BEFORE INSERT ON public.user_feedback
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_user_feedback_rate_limit();

COMMIT;
