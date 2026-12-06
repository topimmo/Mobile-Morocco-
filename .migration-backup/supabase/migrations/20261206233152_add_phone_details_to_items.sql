ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS phone_details jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.items.phone_details IS
  'Structured phone specifications: color, storage, RAM, battery health/capacity, screen, processor, cameras, OS, network, SIM, warranty, accessories and condition notes';

CREATE INDEX IF NOT EXISTS idx_items_phone_details
  ON public.items USING GIN (phone_details);
