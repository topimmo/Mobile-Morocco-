\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create or replace function auth.role() returns text language sql stable as $$
  select nullif(current_setting('request.jwt.claim.role', true), '')
$$;
create table public.profiles (
  id uuid primary key, user_type text, role text, is_admin boolean default false,
  is_verified boolean default false, is_active boolean default true,
  subscription_type text default 'free'
);
create or replace function public.is_admin() returns boolean language sql stable as $$ select false $$;
create or replace function public.owns_store(target_store_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.stores s where s.id = target_store_id and s.user_id = (select auth.uid()))
$$;
create table public.stores (id uuid primary key default gen_random_uuid(), user_id uuid not null);
create table public.items (id uuid primary key default gen_random_uuid(), store_id uuid not null);
create table public.repair_shops (id uuid primary key default gen_random_uuid(), user_id uuid not null);
create table public.repair_services (id uuid primary key default gen_random_uuid(), store_id uuid not null);
create table public.listings (id uuid primary key default gen_random_uuid(), user_id uuid not null);
create table public.ad_campaigns (
  id uuid primary key default gen_random_uuid(), advertiser_id uuid not null,
  status text not null, payment_status text not null,
  total_impressions integer not null default 0, total_clicks integer not null default 0
);
alter table public.stores enable row level security;
alter table public.items enable row level security;
alter table public.repair_shops enable row level security;
alter table public.repair_services enable row level security;
alter table public.listings enable row level security;
alter table public.ad_campaigns enable row level security;
grant usage on schema public, auth to authenticated, anon;
grant execute on function auth.uid(), auth.role(), public.is_admin(), public.owns_store(uuid) to authenticated, anon;
grant select, insert, update, delete on public.profiles, public.stores, public.items,
  public.repair_shops, public.repair_services, public.listings, public.ad_campaigns to authenticated;
create or replace function public.prevent_profile_privilege_changes() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null and auth.uid() = old.id
     and (new.role is distinct from old.role or new.user_type is distinct from old.user_type
          or new.is_admin is distinct from old.is_admin) then
    raise exception 'Account type and permissions cannot be changed by the account owner' using errcode = '42501';
  end if;
  return new;
end $$;
