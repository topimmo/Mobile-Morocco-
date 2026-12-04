-- Allow authenticated owners to manage pending inventory and repair services
-- even when their store is not yet publicly approved.
-- The SECURITY DEFINER helper avoids recursive RLS evaluation on stores.
create or replace function public.owns_store(target_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.stores s
    where s.id = target_store_id
      and s.user_id = (select auth.uid())
  );
$$;

revoke all on function public.owns_store(uuid) from public;
grant execute on function public.owns_store(uuid) to authenticated;

drop policy if exists items_owner_all on public.items;
create policy items_owner_all
on public.items
for all
to authenticated
using (public.owns_store(store_id))
with check (public.owns_store(store_id));

drop policy if exists repair_services_owner_all on public.repair_services;
create policy repair_services_owner_all
on public.repair_services
for all
to authenticated
using (public.owns_store(store_id))
with check (public.owns_store(store_id));