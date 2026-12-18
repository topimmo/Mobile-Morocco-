-- Cover the merchant_prospects.invited_user_id foreign key.
-- Partial index avoids storing null invitee references while supporting FK lookups.
create index if not exists merchant_prospects_invited_user_id_idx
  on public.merchant_prospects (invited_user_id)
  where invited_user_id is not null;
