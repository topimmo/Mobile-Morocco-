-- Link a merchant prospect to an existing unowned repair-shop directory record.
-- The relation is private CRM metadata; it does not publish or alter the repair-shop record.
alter table public.merchant_prospects
  add column if not exists linked_repair_shop_id uuid
  references public.repair_shops(id) on delete set null;

create unique index if not exists merchant_prospects_linked_repair_shop_uidx
  on public.merchant_prospects (linked_repair_shop_id)
  where linked_repair_shop_id is not null;
