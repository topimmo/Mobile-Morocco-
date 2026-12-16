-- Merchant outreach and catalog-import staging foundation.
-- Imported material remains private and is never copied into public marketplace tables
-- until source rights and merchant consent have been reviewed.

create table if not exists public.merchant_prospects (
  id uuid primary key default gen_random_uuid(),
  business_name text not null check (char_length(btrim(business_name)) between 2 and 180),
  business_type text not null check (business_type in ('phone_store','computer_store','parts_supplier','repair_shop','multi_category')),
  city text,
  source_url text,
  public_contact text,
  contact_channel text not null default 'whatsapp' check (contact_channel in ('whatsapp','phone','email','website','other')),
  outreach_status text not null default 'not_contacted' check (outreach_status in ('not_contacted','prepared','sent','replied','follow_up','closed')),
  consent_status text not null default 'unknown' check (consent_status in ('unknown','requested','granted','declined','withdrawn')),
  preview_status text not null default 'not_ready' check (preview_status in ('not_ready','preparing','ready','shared','approved','declined','expired')),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.catalog_import_candidates (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid references public.merchant_prospects(id) on delete cascade,
  candidate_type text not null check (candidate_type in ('store','repair_shop','item','repair_service')),
  source_url text not null,
  source_name text,
  source_rights_status text not null default 'unknown' check (source_rights_status in ('unknown','licensed','permission_granted','public_domain','not_reusable')),
  source_rights_notes text,
  candidate_data jsonb not null default '{}'::jsonb,
  media_manifest jsonb not null default '[]'::jsonb check (jsonb_typeof(media_manifest) = 'array'),
  consent_required boolean not null default true,
  consent_status text not null default 'unknown' check (consent_status in ('unknown','requested','granted','declined','withdrawn')),
  review_status text not null default 'collected' check (review_status in ('collected','needs_review','ready_for_preview','approved','rejected','withdrawn')),
  dedupe_key text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_for_publication_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_candidate_source_url_nonempty check (char_length(btrim(source_url)) > 0)
);

create index if not exists merchant_prospects_status_created_idx
  on public.merchant_prospects (outreach_status, created_at desc);
create index if not exists merchant_prospects_consent_status_idx
  on public.merchant_prospects (consent_status, preview_status);
create index if not exists catalog_candidates_prospect_idx
  on public.catalog_import_candidates (prospect_id, review_status, created_at desc);
create index if not exists catalog_candidates_type_status_idx
  on public.catalog_import_candidates (candidate_type, review_status, created_at desc);
create index if not exists catalog_candidates_created_by_idx
  on public.catalog_import_candidates (created_by);
create index if not exists catalog_candidates_reviewed_by_idx
  on public.catalog_import_candidates (reviewed_by);
create index if not exists merchant_prospects_created_by_idx
  on public.merchant_prospects (created_by);
create unique index if not exists catalog_candidates_dedupe_key_uidx
  on public.catalog_import_candidates (dedupe_key)
  where dedupe_key is not null;

alter table public.merchant_prospects enable row level security;
alter table public.catalog_import_candidates enable row level security;

revoke all on table public.merchant_prospects from anon, authenticated;
revoke all on table public.catalog_import_candidates from anon, authenticated;
grant select, insert, update, delete on table public.merchant_prospects to authenticated;
grant select, insert, update, delete on table public.catalog_import_candidates to authenticated;

drop policy if exists merchant_prospects_admin_all on public.merchant_prospects;
create policy merchant_prospects_admin_all
  on public.merchant_prospects
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists catalog_import_candidates_admin_all on public.catalog_import_candidates;
create policy catalog_import_candidates_admin_all
  on public.catalog_import_candidates
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

comment on table public.merchant_prospects is
  'Private CRM records for Moroccan merchant outreach. Never exposed to public visitors.';
comment on table public.catalog_import_candidates is
  'Private staging area for imported catalog/store/service candidates. Source and rights metadata remain internal; public publication requires explicit review and applicable consent.';
