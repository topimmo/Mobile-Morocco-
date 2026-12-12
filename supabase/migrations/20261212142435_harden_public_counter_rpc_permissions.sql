-- Harden public counter RPCs without exposing privileged helpers.
-- Public wrappers run as SECURITY INVOKER. The private helper functions remain
-- SECURITY DEFINER and are callable only through these allow-listed wrappers.
-- Keep the private schema out of Supabase Data API exposed schemas.

BEGIN;

ALTER FUNCTION public.increment_ad_click(uuid) SECURITY INVOKER;
ALTER FUNCTION public.increment_ad_impression(uuid) SECURITY INVOKER;
ALTER FUNCTION public.increment_item_counter(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.increment_listing_view(uuid) SECURITY INVOKER;
ALTER FUNCTION public.increment_service_counter(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.increment_shop_counter(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.increment_store_counter(uuid, text) SECURITY INVOKER;

GRANT USAGE ON SCHEMA private TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bump_public_counter(text, uuid, text)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.bump_public_ad_counter(uuid, text)
  TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION private.consume_public_write_limit(text, uuid, integer, integer)
  FROM PUBLIC, anon, authenticated;

COMMIT;
