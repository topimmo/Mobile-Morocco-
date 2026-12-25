-- Aggregate public category counts in one request instead of six separate exact-count scans.
-- SECURITY INVOKER preserves the caller's existing RLS visibility for items and stores.

begin;

create or replace function public.get_public_homepage_category_counts()
returns table (item_type text, total_count bigint)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select i.item_type, count(*)::bigint as total_count
  from public.items as i
  where i.status = 'approved'
    and i.item_type in ('phone', 'spare_part', 'computer', 'gaming', 'computer_part', 'equipment')
    and exists (
      select 1
      from public.stores as s
      where s.id = i.store_id
        and s.status = 'approved'
        and s.directory_verification_status = 'owner_confirmed'
    )
  group by i.item_type;
$$;

revoke all on function public.get_public_homepage_category_counts() from public;
grant execute on function public.get_public_homepage_category_counts() to anon, authenticated;

commit;
