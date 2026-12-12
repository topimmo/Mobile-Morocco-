-- Add Gaming & video games as a first-class marketplace item type.
-- Additive schema change: existing item rows and statuses are preserved.

ALTER TABLE public.items
  DROP CONSTRAINT IF EXISTS items_item_type_check;

ALTER TABLE public.items
  ADD CONSTRAINT items_item_type_check
  CHECK (item_type IN (
    'phone',
    'spare_part',
    'equipment',
    'computer',
    'computer_part',
    'donor_phone',
    'gaming'
  ));

ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS gaming_details JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.items
  DROP CONSTRAINT IF EXISTS items_gaming_details_object_check;

ALTER TABLE public.items
  ADD CONSTRAINT items_gaming_details_object_check
  CHECK (jsonb_typeof(gaming_details) = 'object');

CREATE INDEX IF NOT EXISTS idx_items_gaming_details
  ON public.items USING GIN (gaming_details)
  WHERE item_type = 'gaming';

COMMENT ON COLUMN public.items.gaming_details IS
  'Gaming listing specifications: category, platform, storage, edition, and included accessories.';
