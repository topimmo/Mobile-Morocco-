-- Align production schema with the app's canonical migration directory and dashboard queries.
BEGIN;

-- Keep the request review flow restricted to owners and administrators.
ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subscription_requests_owner_read ON public.subscription_requests;
CREATE POLICY subscription_requests_owner_read
  ON public.subscription_requests FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.is_admin()));

-- The application stores proof/confirmation metadata on upgrade requests.
ALTER TABLE public.subscription_requests
  ADD COLUMN IF NOT EXISTS payment_confirmed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_reference text;

-- Campaign manager reads/writes these legacy-compatible fields.
ALTER TABLE public.ad_campaigns
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS payment_proof_url text,
  ADD COLUMN IF NOT EXISTS duration_days integer,
  ADD COLUMN IF NOT EXISTS fixed_total numeric(12,2),
  ADD COLUMN IF NOT EXISTS currency text;

UPDATE public.ad_campaigns
SET currency = COALESCE(NULLIF(currency,''), NULLIF(price_currency,''), 'MAD'),
    fixed_total = COALESCE(fixed_total, price_amount_mad),
    duration_days = COALESCE(duration_days, GREATEST(1, end_date - start_date + 1))
WHERE currency IS NULL OR fixed_total IS NULL OR duration_days IS NULL;

ALTER TABLE public.ad_campaigns
  ALTER COLUMN currency SET DEFAULT 'MAD',
  ALTER COLUMN duration_days SET DEFAULT 1;

CREATE INDEX IF NOT EXISTS subscription_requests_plan_id_idx
  ON public.subscription_requests(plan_id);
CREATE INDEX IF NOT EXISTS subscription_requests_reviewed_by_idx
  ON public.subscription_requests(reviewed_by);

COMMIT;
NOTIFY pgrst, 'reload schema';