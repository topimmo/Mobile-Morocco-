create or replace function private.get_active_ad_banner(p_page text, p_slot text)
returns table(booking jsonb, campaign jsonb)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    pg_catalog.jsonb_build_object(
      'id', b.id,
      'page', b.page,
      'slot', b.slot,
      'start_date', b.start_date,
      'end_date', b.end_date
    ) as booking,
    pg_catalog.jsonb_build_object(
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

create or replace function private.record_commercial_ad_event(
  p_campaign_id uuid,
  p_booking_id uuid,
  p_event_type text,
  p_page text,
  p_slot text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_inserted integer;
begin
  if p_event_type not in ('impression', 'click') then
    raise exception 'Unsupported commercial ad event type'
      using errcode = '22023';
  end if;

  insert into public.ad_events (
    campaign_id, booking_id, event_type, page, slot
  ) values (
    p_campaign_id, p_booking_id, p_event_type, p_page, p_slot
  );

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$function$;

create or replace function public.get_active_ad_banner(p_page text, p_slot text)
returns table(booking jsonb, campaign jsonb)
language sql
stable
security invoker
set search_path = ''
as $function$
  select * from private.get_active_ad_banner(p_page, p_slot);
$function$;

create or replace function public.record_commercial_ad_event(
  p_campaign_id uuid,
  p_booking_id uuid,
  p_event_type text,
  p_page text,
  p_slot text
)
returns boolean
language sql
security invoker
set search_path = ''
as $function$
  select private.record_commercial_ad_event(
    p_campaign_id, p_booking_id, p_event_type, p_page, p_slot
  );
$function$;

grant usage on schema private to anon, authenticated;
revoke all on function private.get_active_ad_banner(text, text) from public, anon, authenticated;
revoke all on function private.record_commercial_ad_event(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function private.get_active_ad_banner(text, text) to anon, authenticated;
grant execute on function private.record_commercial_ad_event(uuid, uuid, text, text, text) to anon, authenticated;

revoke all on function public.get_active_ad_banner(text, text) from public, anon, authenticated;
revoke all on function public.record_commercial_ad_event(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.get_active_ad_banner(text, text) to anon, authenticated;
grant execute on function public.record_commercial_ad_event(uuid, uuid, text, text, text) to anon, authenticated;
