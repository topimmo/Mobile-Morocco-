create or replace function public.consume_edge_function_rate_limit(
  p_scope text,
  p_target_id uuid,
  p_max_events integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private, auth, extensions, pg_temp
as $function$
declare
  v_headers jsonb;
  v_client_ip text;
begin
  v_headers := coalesce(
    nullif(current_setting('request.headers', true), '')::jsonb,
    '{}'::jsonb
  );
  v_client_ip := nullif(btrim(v_headers->>'x-mm-client-ip'), '');

  -- This RPC is executable only by service_role. The Edge Function forwards
  -- the Cloudflare-verified client IP in this private application header so
  -- Cloudflare cannot replace it with the Edge worker's outbound IP.
  if v_client_ip is null
     or length(v_client_ip) > 64
     or v_client_ip !~ '^[0-9A-Fa-f:.]+$' then
    raise exception 'Trusted client IP header is missing or invalid'
      using errcode = '22023';
  end if;

  perform set_config(
    'request.headers',
    jsonb_set(v_headers, '{cf-connecting-ip}', to_jsonb(v_client_ip), true)::text,
    true
  );

  return private.consume_public_write_limit(
    p_scope,
    p_target_id,
    p_max_events,
    p_window_seconds
  );
end;
$function$;

revoke all on function public.consume_edge_function_rate_limit(text, uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_edge_function_rate_limit(text, uuid, integer, integer)
  to service_role;
