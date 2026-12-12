-- Backward-compatible fields used by the existing commercial campaign admin screen.
ALTER TABLE public.ad_campaigns
 ADD COLUMN IF NOT EXISTS description text,
 ADD COLUMN IF NOT EXISTS payment_proof_url text,
 ADD COLUMN IF NOT EXISTS duration_days integer,
 ADD COLUMN IF NOT EXISTS fixed_total numeric(12,2),
 ADD COLUMN IF NOT EXISTS currency text;
UPDATE public.ad_campaigns
SET currency=COALESCE(NULLIF(currency,''),NULLIF(price_currency,''),'MAD'),
 fixed_total=COALESCE(fixed_total,price_amount_mad),
 duration_days=COALESCE(duration_days,GREATEST(1,end_date-start_date+1))
WHERE currency IS NULL OR fixed_total IS NULL OR duration_days IS NULL;
ALTER TABLE public.ad_campaigns ALTER COLUMN currency SET DEFAULT 'MAD';
ALTER TABLE public.ad_campaigns ALTER COLUMN duration_days SET DEFAULT 1;
NOTIFY pgrst, 'reload schema';