-- Device catalog foundation for Mobile Morocco.
-- Additive only: existing item/listing rows and frontend presentation are untouched.
-- Imported records remain draft + unverified until reviewed by an administrator.

create table if not exists public.device_catalog (
  id uuid primary key default gen_random_uuid(),
  device_type text not null
    check (device_type in ('phone', 'laptop', 'tablet', 'desktop', 'component')),
  brand text not null,
  model text not null,
  variant text not null default '',
  normalized_key text not null,
  manufacturer_model_code text,
  specifications jsonb not null default '{}'::jsonb
    check (jsonb_typeof(specifications) = 'object'),
  primary_source_provider text not null,
  primary_source_record_id text not null,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  catalog_status text not null default 'draft'
    check (catalog_status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_catalog_primary_source_unique
    unique (primary_source_provider, primary_source_record_id)
);

create index if not exists device_catalog_normalized_key_idx
  on public.device_catalog (normalized_key);
create index if not exists device_catalog_type_brand_model_idx
  on public.device_catalog (device_type, brand, model);
create index if not exists device_catalog_public_lookup_idx
  on public.device_catalog (catalog_status, verification_status, device_type);

create table if not exists public.device_catalog_sources (
  id uuid primary key default gen_random_uuid(),
  device_catalog_id uuid not null
    references public.device_catalog(id) on delete cascade,
  source_provider text not null,
  source_record_id text not null,
  source_url text not null,
  license_id text not null,
  attribution_text text not null,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_catalog_sources_provider_record_unique
    unique (source_provider, source_record_id)
);

create index if not exists device_catalog_sources_catalog_id_idx
  on public.device_catalog_sources (device_catalog_id);

-- Nullable foreign keys preserve compatibility with every existing listing/item.
alter table public.items
  add column if not exists device_catalog_id uuid;

alter table public.listings
  add column if not exists device_catalog_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'items_device_catalog_id_fkey'
      and conrelid = 'public.items'::regclass
  ) then
    alter table public.items
      add constraint items_device_catalog_id_fkey
      foreign key (device_catalog_id)
      references public.device_catalog(id)
      on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'listings_device_catalog_id_fkey'
      and conrelid = 'public.listings'::regclass
  ) then
    alter table public.listings
      add constraint listings_device_catalog_id_fkey
      foreign key (device_catalog_id)
      references public.device_catalog(id)
      on delete set null;
  end if;
end
$$;

create index if not exists items_device_catalog_id_idx
  on public.items (device_catalog_id);
create index if not exists listings_device_catalog_id_idx
  on public.listings (device_catalog_id);

-- Use a narrowly scoped helper because this repository does not define private.device_catalog_is_admin().
-- The function reads only the caller's own profile and is not exposed through the public schema.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.device_catalog_is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select coalesce((
    select (p.is_admin is true or p.role = 'admin')
    from public.profiles p
    where p.id = (select auth.uid())
  ), false);
$function$;

revoke all on function private.device_catalog_is_admin() from public;
grant execute on function private.device_catalog_is_admin() to authenticated;

alter table public.device_catalog enable row level security;
alter table public.device_catalog_sources enable row level security;

drop policy if exists device_catalog_public_read on public.device_catalog;
create policy device_catalog_public_read
  on public.device_catalog
  for select
  to anon, authenticated
  using (catalog_status = 'published' and verification_status = 'verified');

drop policy if exists device_catalog_admin_all on public.device_catalog;
create policy device_catalog_admin_all
  on public.device_catalog
  for all
  to authenticated
  using (private.device_catalog_is_admin())
  with check (private.device_catalog_is_admin());

drop policy if exists device_catalog_sources_public_read on public.device_catalog_sources;
create policy device_catalog_sources_public_read
  on public.device_catalog_sources
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.device_catalog dc
      where dc.id = device_catalog_id
        and dc.catalog_status = 'published'
        and dc.verification_status = 'verified'
    )
  );

drop policy if exists device_catalog_sources_admin_all on public.device_catalog_sources;
create policy device_catalog_sources_admin_all
  on public.device_catalog_sources
  for all
  to authenticated
  using (private.device_catalog_is_admin())
  with check (private.device_catalog_is_admin());

grant select on public.device_catalog, public.device_catalog_sources to anon, authenticated;
grant insert, update, delete on public.device_catalog, public.device_catalog_sources to authenticated;
grant all on public.device_catalog, public.device_catalog_sources to service_role;

comment on table public.device_catalog is
  'Canonical device specifications; seller prices and listing media remain in items/listings.';
comment on table public.device_catalog_sources is
  'Source and license provenance for canonical device specifications.';
comment on column public.items.device_catalog_id is
  'Optional link to canonical device catalog; nullable for legacy compatibility.';
comment on column public.listings.device_catalog_id is
  'Optional link to canonical device catalog; nullable for legacy compatibility.';
