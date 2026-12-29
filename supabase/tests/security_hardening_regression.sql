-- Disposable regression suite for the security hardening migrations.
-- Run with a database role allowed to SET ROLE authenticated.
-- All inserted rows and rate-limit buckets are rolled back at the end.

BEGIN;

CREATE TEMP TABLE security_test_context (
  employer_id uuid,
  applicant_one_id uuid,
  applicant_two_id uuid,
  admin_id uuid,
  job_one_id uuid,
  job_two_id uuid,
  application_one_id uuid,
  application_two_id uuid
) ON COMMIT DROP;

GRANT SELECT ON security_test_context TO authenticated;

DO $seed$
DECLARE
  v_employer uuid;
  v_applicant_one uuid;
  v_applicant_two uuid;
  v_admin uuid;
  v_job_one uuid := gen_random_uuid();
  v_job_two uuid := gen_random_uuid();
  v_application_one uuid := gen_random_uuid();
  v_application_two uuid := gen_random_uuid();
BEGIN
  SELECT u.id INTO STRICT v_employer
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE COALESCE(p.is_admin, false) = false
  ORDER BY u.created_at
  OFFSET 0 LIMIT 1;

  SELECT u.id INTO STRICT v_applicant_one
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE COALESCE(p.is_admin, false) = false AND u.id <> v_employer
  ORDER BY u.created_at
  OFFSET 0 LIMIT 1;

  SELECT u.id INTO STRICT v_applicant_two
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE COALESCE(p.is_admin, false) = false
    AND u.id NOT IN (v_employer, v_applicant_one)
  ORDER BY u.created_at
  OFFSET 0 LIMIT 1;

  SELECT u.id INTO STRICT v_admin
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE p.is_admin = true
  ORDER BY u.created_at
  LIMIT 1;

  INSERT INTO security_test_context VALUES (
    v_employer, v_applicant_one, v_applicant_two, v_admin,
    v_job_one, v_job_two, v_application_one, v_application_two
  );

  INSERT INTO public.job_listings (id, creator_id, title, status)
  VALUES
    (v_job_one, v_employer, 'Temporary security regression A', 'open'),
    (v_job_two, v_employer, 'Temporary security regression B', 'open');

  INSERT INTO public.job_applications (id, job_id, technician_id, cover_note, status)
  VALUES
    (v_application_one, v_job_one, v_applicant_one, 'owner regression', 'pending'),
    (v_application_two, v_job_two, v_applicant_two, 'applicant regression', 'pending');
END;
$seed$;

SET LOCAL request.headers = '{"cf-connecting-ip":"198.51.100.88","user-agent":"security-regression"}';
SET LOCAL request.jwt.claim.role = 'authenticated';
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('role','authenticated','sub',(SELECT employer_id FROM security_test_context))::text,
  true
);
SELECT set_config('request.jwt.claim.sub',(SELECT employer_id::text FROM security_test_context),true);
SET LOCAL ROLE authenticated;

-- Job owner can accept a pending application.
UPDATE public.job_applications
SET status = 'accepted'
WHERE id = (SELECT application_one_id FROM security_test_context);

DO $owner_checks$
DECLARE
  v_blocked boolean := false;
BEGIN
  IF (SELECT status FROM public.job_applications
      WHERE id = (SELECT application_one_id FROM security_test_context)) <> 'accepted' THEN
    RAISE EXCEPTION 'Job owner could not accept a pending application';
  END IF;

  BEGIN
    UPDATE public.job_applications
    SET updated_at = '2000-01-01'::timestamptz
    WHERE id = (SELECT application_two_id FROM security_test_context);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;

  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Job owner could directly alter updated_at';
  END IF;
END;
$owner_checks$;

RESET ROLE;
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('role','authenticated','sub',(SELECT applicant_two_id FROM security_test_context))::text,
  true
);
SELECT set_config('request.jwt.claim.sub',(SELECT applicant_two_id::text FROM security_test_context),true);
SET LOCAL ROLE authenticated;

-- Applicant can withdraw their own pending application.
UPDATE public.job_applications
SET status = 'withdrawn'
WHERE id = (SELECT application_two_id FROM security_test_context);

DO $applicant_checks$
DECLARE
  v_rows integer;
BEGIN
  IF (SELECT status FROM public.job_applications
      WHERE id = (SELECT application_two_id FROM security_test_context)) <> 'withdrawn' THEN
    RAISE EXCEPTION 'Applicant could not withdraw their own pending application';
  END IF;

  -- RLS must make a withdrawn application unwritable to its former applicant.
  UPDATE public.job_applications
  SET job_id = gen_random_uuid()
  WHERE id = (SELECT application_two_id FROM security_test_context);
  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'Withdrawn application remained writable';
  END IF;
END;
$applicant_checks$;

RESET ROLE;
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('role','authenticated','sub',(SELECT admin_id FROM security_test_context))::text,
  true
);
SELECT set_config('request.jwt.claim.sub',(SELECT admin_id::text FROM security_test_context),true);
SET LOCAL ROLE authenticated;

-- Admin retains the existing privileged ALL policy and bypasses the field guard.
UPDATE public.job_applications
SET updated_at = '2001-01-01'::timestamptz
WHERE id = (SELECT application_two_id FROM security_test_context);

RESET ROLE;

-- Analytics metrics cannot be changed directly by a normal authenticated user.
CREATE TEMP TABLE security_test_ad_guard (
  id uuid,
  impressions integer,
  clicks integer,
  title text
);
INSERT INTO security_test_ad_guard VALUES (gen_random_uuid(), 0, 0, 'before');
CREATE TRIGGER security_test_ad_guard_trigger
BEFORE UPDATE ON security_test_ad_guard
FOR EACH ROW EXECUTE FUNCTION public.guard_ad_analytics_metrics();
GRANT SELECT, UPDATE ON security_test_ad_guard TO authenticated;

SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('role','authenticated','sub',(SELECT applicant_two_id FROM security_test_context))::text,
  true
);
SELECT set_config('request.jwt.claim.sub',(SELECT applicant_two_id::text FROM security_test_context),true);
SET LOCAL ROLE authenticated;

DO $ad_guard_checks$
DECLARE
  v_blocked boolean := false;
BEGIN
  BEGIN
    UPDATE security_test_ad_guard SET clicks = 1;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;

  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Authenticated user could directly inflate ad clicks';
  END IF;

  UPDATE security_test_ad_guard SET title = 'ordinary update';
  IF (SELECT title FROM security_test_ad_guard) <> 'ordinary update' THEN
    RAISE EXCEPTION 'Ordinary ad field update was unexpectedly blocked';
  END IF;
END;
$ad_guard_checks$;

RESET ROLE;

DO $privilege_and_rate_checks$
DECLARE
  v_one boolean;
  v_two boolean;
  v_three boolean;
  v_count integer;
  v_target uuid := gen_random_uuid();
  i integer;
BEGIN
  IF has_table_privilege('anon','public.job_applications','UPDATE') THEN
    RAISE EXCEPTION 'anon can update job applications';
  END IF;

  IF NOT has_table_privilege('authenticated','public.job_applications','UPDATE') THEN
    RAISE EXCEPTION 'authenticated update grant required by admin policy is missing';
  END IF;

  IF has_function_privilege('anon','public.owns_store(uuid)','EXECUTE') THEN
    RAISE EXCEPTION 'anon can execute owns_store';
  END IF;

  IF has_schema_privilege('anon','private','USAGE')
     OR has_function_privilege('anon','private.consume_public_write_limit(text,uuid,integer,integer)','EXECUTE') THEN
    RAISE EXCEPTION 'Private rate limiter is exposed to anon';
  END IF;

  v_one := private.consume_public_write_limit('security_test',v_target,2,60);
  v_two := private.consume_public_write_limit('security_test',v_target,2,60);
  v_three := private.consume_public_write_limit('security_test',v_target,2,60);

  IF v_one IS DISTINCT FROM true OR v_two IS DISTINCT FROM true OR v_three IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Rate limiter threshold is incorrect';
  END IF;

  -- Invalid item IDs must not allocate per-target buckets.
  v_target := gen_random_uuid();
  PERFORM public.increment_item_counter(v_target,'view');
  IF EXISTS (
    SELECT 1 FROM private.public_write_rate_limit_buckets
    WHERE scope = 'counter:items:view' AND target_id = v_target
  ) THEN
    RAISE EXCEPTION 'Unknown item target allocated a rate-limit bucket';
  END IF;

  -- Exercise throttling against a real approved item; invalid IDs are rejected above.
  SELECT id INTO v_target FROM public.items WHERE status = 'approved' LIMIT 1;
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'Regression suite requires at least one approved item';
  END IF;

  FOR i IN 1..31 LOOP
    PERFORM public.increment_item_counter(v_target,'view');
  END LOOP;

  SELECT event_count INTO v_count
  FROM private.public_write_rate_limit_buckets
  WHERE scope = 'counter:items:view' AND target_id = v_target;

  IF v_count <> 31 THEN
    RAISE EXCEPTION 'Item counter did not invoke the rate limiter';
  END IF;

  -- Unknown ad IDs must not allocate rate-limit buckets.
  v_target := gen_random_uuid();
  FOR i IN 1..11 LOOP
    PERFORM public.increment_ad_click(v_target);
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM private.public_write_rate_limit_buckets
    WHERE scope = 'ad_click' AND target_id = v_target
  ) THEN
    RAISE EXCEPTION 'Unknown ad target allocated a rate-limit bucket';
  END IF;

  -- Exercise the ad throttle against an existing active ad when available.
  SELECT id INTO v_target FROM public.ads WHERE is_active = true LIMIT 1;
  IF v_target IS NOT NULL THEN
    FOR i IN 1..11 LOOP
      PERFORM public.increment_ad_click(v_target);
    END LOOP;

    SELECT event_count INTO v_count
    FROM private.public_write_rate_limit_buckets
    WHERE scope = 'ad_click' AND target_id = v_target;

    IF v_count <> 11 THEN
      RAISE EXCEPTION 'Ad click did not invoke the rate limiter';
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.ads'::regclass
      AND tgname = 'aa_guard_ad_analytics_metrics'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Ad metric guard trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.store_reviews'::regclass
      AND tgname = 'zz_public_write_rate_limit'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Store review rate-limit trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.store_reviews'::regclass
      AND tgname = 'aa_force_store_review_pending'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Store review moderation guard trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_reviews'
      AND policyname = 'store_reviews_auth_insert'
      AND cmd = 'INSERT'
      AND roles = ARRAY['authenticated']::name[]
      AND with_check ILIKE '%pending%'
      AND with_check ILIKE '%reviewer_name%'
  ) THEN
    RAISE EXCEPTION 'Store review INSERT policy does not enforce authenticated pending submissions';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_reviews'
      AND cmd IN ('INSERT', 'ALL')
      AND ('anon' = ANY(roles) OR 'public' = ANY(roles))
  ) THEN
    RAISE EXCEPTION 'Anonymous store review INSERT policy remains active';
  END IF;

  IF has_column_privilege('anon','public.store_reviews','reviewer_phone','SELECT')
     OR has_column_privilege('authenticated','public.store_reviews','reviewer_phone','SELECT') THEN
    RAISE EXCEPTION 'Reviewer phone PII is exposed to public client roles';
  END IF;

  IF NOT has_column_privilege('anon','public.store_reviews','reviewer_name','SELECT')
     OR NOT has_column_privilege('anon','public.store_reviews','rating','SELECT')
     OR NOT has_column_privilege('service_role','public.store_reviews','reviewer_phone','SELECT') THEN
    RAISE EXCEPTION 'Safe public review fields or service-role phone access were not preserved';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.ad_events'::regclass
      AND tgname = 'zz_public_write_rate_limit'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Ad event rate-limit trigger is missing';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname IN (
        'auth_update_item_images', 'auth_delete_item_images',
        'auth_update_store_images', 'auth_delete_store_images'
      )
  ) THEN
    RAISE EXCEPTION 'Legacy bucket-wide Storage policies remain active';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'authenticated users upload own item images'
      AND cmd = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'Item image ownership policy is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'authenticated users upload own store images'
      AND cmd = 'INSERT'
  ) THEN
    RAISE EXCEPTION 'Store image ownership policy is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'item images are public'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Public item image reads were not preserved';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'store images are public'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Public store image reads were not preserved';
  END IF;
END;
$privilege_and_rate_checks$;


-- Store reviews must always enter moderation as pending, even if a client
-- explicitly supplies status='approved'. The per-store/IP throttle must also
-- reject a fourth submission in the same hour.
CREATE TEMP TABLE security_test_review_context (
  store_id uuid,
  review_one uuid,
  review_two uuid,
  review_three uuid,
  review_four uuid
) ON COMMIT DROP;

INSERT INTO security_test_review_context
SELECT
  (SELECT id FROM public.stores WHERE status = 'approved' ORDER BY created_at LIMIT 1),
  gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid();

DO $review_context_check$
BEGIN
  IF (SELECT store_id FROM security_test_review_context) IS NULL THEN
    RAISE EXCEPTION 'Review regression suite requires an approved store';
  END IF;
END;
$review_context_check$;

GRANT SELECT ON security_test_review_context TO authenticated;
SELECT set_config(
  'request.headers',
  '{"cf-connecting-ip":"198.51.100.89","user-agent":"security-review-regression"}',
  true
);
SELECT set_config(
  'request.jwt.claims',
  jsonb_build_object('role','authenticated','sub',(SELECT applicant_two_id FROM security_test_context))::text,
  true
);
SELECT set_config('request.jwt.claim.sub',(SELECT applicant_two_id::text FROM security_test_context),true);
SET LOCAL ROLE authenticated;

DO $review_insert_checks$
DECLARE
  v_store uuid;
  v_ids uuid[];
  v_limited boolean := false;
BEGIN
  SELECT store_id, ARRAY[review_one, review_two, review_three, review_four]
    INTO v_store, v_ids
  FROM security_test_review_context;

  INSERT INTO public.store_reviews (id, store_id, reviewer_name, rating, comment, status)
  VALUES (v_ids[1], v_store, 'Security regression one', 5, 'Pending moderation check', 'approved');

  INSERT INTO public.store_reviews (id, store_id, reviewer_name, rating, comment)
  VALUES (v_ids[2], v_store, 'Security regression two', 5, 'Rate limit check');

  INSERT INTO public.store_reviews (id, store_id, reviewer_name, rating, comment)
  VALUES (v_ids[3], v_store, 'Security regression three', 5, 'Rate limit check');

  BEGIN
    INSERT INTO public.store_reviews (id, store_id, reviewer_name, rating, comment)
    VALUES (v_ids[4], v_store, 'Security regression four', 5, 'Rate limit check');
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    v_limited := true;
  END;

  IF NOT v_limited THEN
    RAISE EXCEPTION 'Fourth store review was not rate limited';
  END IF;
END;
$review_insert_checks$;

RESET ROLE;

DO $review_persisted_checks$
DECLARE
  v_ids uuid[];
  v_status text;
  v_count integer;
BEGIN
  SELECT ARRAY[review_one, review_two, review_three, review_four]
    INTO v_ids
  FROM security_test_review_context;

  SELECT status INTO v_status FROM public.store_reviews WHERE id = v_ids[1];
  IF v_status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Client-supplied approved review bypassed moderation';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.store_reviews
  WHERE id = ANY(v_ids[1:3]) AND status = 'pending';

  IF v_count <> 3 THEN
    RAISE EXCEPTION 'Expected three pending review submissions, found %', v_count;
  END IF;

  IF EXISTS (SELECT 1 FROM public.store_reviews WHERE id = v_ids[4]) THEN
    RAISE EXCEPTION 'Rate-limited fourth review was unexpectedly inserted';
  END IF;
END;
$review_persisted_checks$;

ROLLBACK;
