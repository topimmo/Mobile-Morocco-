-- Public visitors must not read the full ad_bookings or ad_campaigns tables.
-- This narrow SECURITY DEFINER RPC exposes only the fields required to render
-- an active, payment-verified campaign for the current Morocco business date.

begin;

create or replace function public.get_active_ad_banner(
  p_page text,
  p_slot text
)
returns table (
  booking jsonb,
  campaign jsonb
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $function$
  select
    jsonb_build_object(
      'id', b.id,
      'page', b.page,
      'slot', b.slot,
      'start_date', b.start_date,
      'end_date', b.end_date
    ) as booking,
    jsonb_build_object(
      'id', c.id,
      'title', c.title,
      'banner_desktop_url', c.banner_desktop_url,
      'banner_mobile_url', c.banner_mobile_url,
      'target_url', c.target_url,
      'status', c.status,
      'payment_status', c.payment_status
    ) as campaign
  from public.ad_bookings as b
  join public.ad_campaigns as c on c.id = b.campaign_id
  where b.page = p_page
    and b.slot = p_slot
    and b.status = 'confirmed'
    and c.status = 'active'
    and c.payment_status = 'verified'
    and b.start_date <= (pg_catalog.now() at time zone 'Africa/Casablanca')::date
    and b.end_date >= (pg_catalog.now() at time zone 'Africa/Casablanca')::date
  order by b.created_at desc
  limit 1;
$function$;

revoke all on function public.get_active_ad_banner(text, text) from public, anon, authenticated;
grant execute on function public.get_active_ad_banner(text, text) to anon, authenticated;

commit;
