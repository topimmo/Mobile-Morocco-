-- Store structured, category-specific listing attributes without overloading descriptions.
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.items.details IS
  'Optional category-specific listing data: phone specifications and spare-part compatibility/condition.';
