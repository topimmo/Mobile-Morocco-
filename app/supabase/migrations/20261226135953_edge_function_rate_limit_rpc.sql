-- Reuse the existing private, salted IP rate-limit buckets for Edge Functions.
-- The wrapper is exposed through PostgREST but executable only by service_role.

create or replace function public.consume_edge_function_rate_limit(
  p_scope text,
  p_target_id uuid,
  p_max_events integer,
  p_window_seconds integer
)
returns boolean
language sql
security definer
set search_path = pg_catalog, private, auth, extensions, pg_temp
as $function$
  select private.consume_public_write_limit(
    p_scope,
    p_target_id,
    p_max_events,
    p_window_seconds
  );
$function$;

revoke all on function public.consume_edge_function_rate_limit(text, uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_edge_function_rate_limit(text, uuid, integer, integer)
  to service_role;
