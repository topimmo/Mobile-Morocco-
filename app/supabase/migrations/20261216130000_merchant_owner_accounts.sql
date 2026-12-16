-- Track merchant account invitations separately from preview consent.
alter table public.merchant_prospects
  add column if not exists owner_email text,
  add column if not exists linked_store_id uuid references public.stores(id) on delete set null,
  add column if not exists invited_user_id uuid references auth.users(id) on delete set null,
  add column if not exists invited_at timestamptz,
  add column if not exists account_status text not null default 'not_invited'
    check (account_status in ('not_invited','invited','active','failed'));

create index if not exists merchant_prospects_linked_store_idx
  on public.merchant_prospects(linked_store_id)
  where linked_store_id is not null;

comment on column public.merchant_prospects.owner_email is
  'Owner-provided email used only for the individual merchant account invitation.';
