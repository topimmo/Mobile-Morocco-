-- Prevent approved child records from becoming public while their parent store
-- is still awaiting review. Owner/admin access remains governed by the existing
-- authenticated policies.

drop policy if exists items_public_read on public.items;
create policy items_public_read
on public.items
for select
to public
using (
  status = 'approved'
  and exists (
    select 1
    from public.stores s
    where s.id = items.store_id
      and s.status = 'approved'
  )
);

drop policy if exists item_images_public_read on public.item_images;
create policy item_images_public_read
on public.item_images
for select
to public
using (
  exists (
    select 1
    from public.items i
    join public.stores s on s.id = i.store_id
    where i.id = item_images.item_id
      and i.status = 'approved'
      and s.status = 'approved'
  )
);

drop policy if exists repair_services_public_read on public.repair_services;
create policy repair_services_public_read
on public.repair_services
for select
to public
using (
  status = 'approved'
  and exists (
    select 1
    from public.stores s
    where s.id = repair_services.store_id
      and s.status = 'approved'
  )
);
