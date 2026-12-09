-- Optional official website for repair workshops.
-- Additive only; existing repair shop rows remain valid.
ALTER TABLE public.repair_shops
  ADD COLUMN IF NOT EXISTS website text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'repair_shops_website_http_check'
      AND conrelid = 'public.repair_shops'::regclass
  ) THEN
    ALTER TABLE public.repair_shops
      ADD CONSTRAINT repair_shops_website_http_check
      CHECK (website IS NULL OR website ~* '^https?://[^[:space:]]+$');
  END IF;
END
$$;
