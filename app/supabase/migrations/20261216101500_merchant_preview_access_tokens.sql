-- Add short-lived, one-way-token access for private merchant previews.
-- The raw token is generated in the admin browser and is never stored in the database.
alter table public.merchant_prospects
  add column if not exists preview_token_hash text,
  add column if not exists preview_expires_at timestamptz,
  add column if not exists preview_shared_at timestamptz,
  add column if not exists consent_recorded_at timestamptz,
  add column if not exists consent_text_version text,
  add column if not exists consent_text text;

create unique index if not exists merchant_prospects_preview_token_hash_uidx
  on public.merchant_prospects (preview_token_hash)
  where preview_token_hash is not null;

alter table public.merchant_prospects
  add constraint merchant_preview_token_hash_format
  check (preview_token_hash is null or preview_token_hash ~ '^[0-9a-f]{64}$');

alter table public.merchant_prospects
  add constraint merchant_preview_expiry_pair
  check ((preview_token_hash is null and preview_expires_at is null) or
         (preview_token_hash is not null and preview_expires_at is not null));

comment on column public.merchant_prospects.preview_token_hash is
  'SHA-256 hash of a random one-time-displayed preview bearer token; raw token is never persisted.';
comment on column public.merchant_prospects.preview_expires_at is
  'Expiry timestamp for the private merchant preview link.';
