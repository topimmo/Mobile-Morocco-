-- Route anonymous impression/click tracking through a narrow RPC.
-- The existing BEFORE INSERT triggers still validate active paid bookings and
-- enforce the per-campaign public write rate limit.

begin;

create or replace function public.record_commercial_ad_event(
  p_campaign_id uuid,
  p_booking_id uuid,
  p_event_type text,
  p_page text,
  p_slot text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_inserted integer;
begin
  if p_event_type not in ('impression', 'click') then
    raise exception 'Unsupported commercial ad event type'
      using errcode = '22023';
  end if;

  insert into public.ad_events (
    campaign_id,
    booking_id,
    event_type,
    page,
    slot
  ) values (
    p_campaign_id,
    p_booking_id,
    p_event_type,
    p_page,
    p_slot
  );

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$function$;

revoke all on function public.record_commercial_ad_event(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_commercial_ad_event(uuid, uuid, text, text, text) to anon, authenticated;

commit;
