-- Prevent public clients from poisoning commercial advertising analytics.
-- The RPC remains available, but it records events only for a currently
-- confirmed booking attached to an active, paid campaign and is rate limited.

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
  v_valid_booking boolean := false;
  v_limit integer;
begin
  if p_campaign_id is null
     or p_booking_id is null
     or p_event_type is null
     or p_event_type not in ('impression', 'click')
     or p_page is null
     or p_slot is null then
    return false;
  end if;

  select exists (
    select 1
    from public.ad_bookings b
    join public.ad_campaigns c on c.id = b.campaign_id
    where b.id = p_booking_id
      and b.campaign_id = p_campaign_id
      and b.page = p_page
      and b.slot = p_slot
      and b.status = 'confirmed'
      and c.status = 'active'
      and c.payment_status = 'verified'
      and b.start_date <= (pg_catalog.now() at time zone 'Africa/Casablanca')::date
      and b.end_date >= (pg_catalog.now() at time zone 'Africa/Casablanca')::date
  ) into v_valid_booking;

  if not v_valid_booking then
    return false;
  end if;

  v_limit := case when p_event_type = 'click' then 10 else 40 end;
  if not private.consume_public_write_limit(
    'commercial_ad_event:' || p_event_type,
    p_booking_id,
    v_limit,
    60
  ) then
    return false;
  end if;

  insert into public.ad_events (
    campaign_id, booking_id, event_type, page, slot
  ) values (
    p_campaign_id, p_booking_id, p_event_type, p_page, p_slot
  );

  return true;
end;
$function$;

-- All public event writes must pass through the validated, rate-limited RPC.
drop policy if exists ad_events_anon_insert on public.ad_events;
drop policy if exists ad_events_auth_insert on public.ad_events;
revoke insert on public.ad_events from anon, authenticated;

-- Keep the narrow RPC callable by public visitors; its SECURITY DEFINER
-- implementation now validates the booking, campaign, dates and rate limit.
revoke all on function private.record_commercial_ad_event(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function private.record_commercial_ad_event(uuid, uuid, text, text, text) to anon, authenticated;
revoke all on function public.record_commercial_ad_event(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_commercial_ad_event(uuid, uuid, text, text, text) to anon, authenticated;
