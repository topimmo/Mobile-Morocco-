-- Enforce the five public account types at the data boundary.
-- Legacy NULL user_type rows retain narrowly scoped compatibility by role.
-- Admin policies remain separate and unchanged.
-- Apply only after reviewing and testing in an isolated Supabase environment.

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Required table public.profiles is missing';
  end if;
end
$$;

drop policy if exists stores_owner_all on public.stores;
create policy stores_owner_all
on public.stores
for all
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type in ('seller', 'technician')
        or (p.user_type is null and p.role in ('merchant', 'agent'))
      )
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type in ('seller', 'technician')
        or (p.user_type is null and p.role in ('merchant', 'agent'))
      )
  )
);

drop policy if exists items_owner_all on public.items;
create policy items_owner_all
on public.items
for all
to authenticated
using (
  public.owns_store(store_id)
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type = 'seller'
        or (p.user_type is null and p.role = 'merchant')
      )
  )
)
with check (
  public.owns_store(store_id)
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type = 'seller'
        or (p.user_type is null and p.role = 'merchant')
      )
  )
);

drop policy if exists repair_shops_owner_all on public.repair_shops;
create policy repair_shops_owner_all
on public.repair_shops
for all
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type = 'repair_shop'
        or (p.user_type is null and p.role = 'merchant')
      )
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type = 'repair_shop'
        or (p.user_type is null and p.role = 'merchant')
      )
  )
);

drop policy if exists repair_services_owner_all on public.repair_services;
create policy repair_services_owner_all
on public.repair_services
for all
to authenticated
using (
  public.owns_store(store_id)
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type in ('repair_shop', 'technician')
        or (p.user_type is null and p.role in ('merchant', 'agent'))
      )
  )
)
with check (
  public.owns_store(store_id)
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type in ('repair_shop', 'technician')
        or (p.user_type is null and p.role in ('merchant', 'agent'))
      )
  )
);

drop policy if exists listings_owner_all on public.listings;
create policy listings_owner_all
on public.listings
for all
to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type in ('repair_shop', 'seller', 'advertiser')
        or (p.user_type is null and p.role in ('merchant', 'user'))
      )
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active is true
      and (
        p.user_type in ('repair_shop', 'seller', 'advertiser')
        or (p.user_type is null and p.role in ('merchant', 'user'))
      )
  )
);

drop policy if exists ad_campaigns_owner_insert_draft on public.ad_campaigns;
create policy ad_campaigns_owner_insert_draft
on public.ad_campaigns
for insert
to authenticated
with check (
  advertiser_id = (select auth.uid())
  and status = 'draft'
  and payment_status = 'pending'
  and total_impressions = 0
  and total_clicks = 0
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.user_type = 'advertiser'
      and p.is_active is true
  )
);

comment on policy stores_owner_all on public.stores is
  'Only active seller/technician accounts may manage stores; legacy NULL-type merchant/agent accounts remain compatible.';
comment on policy items_owner_all on public.items is
  'Only active seller accounts may manage store items; legacy NULL-type merchant accounts remain compatible.';
comment on policy repair_shops_owner_all on public.repair_shops is
  'Only active repair-shop accounts may manage repair shop profiles; legacy NULL-type merchant accounts remain compatible.';
comment on policy repair_services_owner_all on public.repair_services is
  'Only active repair-shop/technician accounts may manage repair services; legacy NULL-type merchant/agent accounts remain compatible.';
comment on policy listings_owner_all on public.listings is
  'Only active repair-shop/seller/advertiser accounts may manage marketplace listings; legacy NULL-type accounts remain compatible.';
comment on policy ad_campaigns_owner_insert_draft on public.ad_campaigns is
  'Only active advertiser accounts may create draft commercial campaigns.';
