-- Harden public counter RPCs while preserving public view/click tracking.
-- These public wrappers intentionally remain SECURITY DEFINER because they
-- call the private schema. Their targets and counter columns are allow-listed,
-- approved records are required, and writes are rate-limited in private helpers.
-- The private helpers themselves must never be directly executable by API roles.

BEGIN;

ALTER FUNCTION public.increment_ad_click(uuid) SECURITY DEFINER;
ALTER FUNCTION public.increment_ad_impression(uuid) SECURITY DEFINER;
ALTER FUNCTION public.increment_item_counter(uuid, text) SECURITY DEFINER;
ALTER FUNCTION public.increment_listing_view(uuid) SECURITY DEFINER;
ALTER FUNCTION public.increment_service_counter(uuid, text) SECURITY DEFINER;
ALTER FUNCTION public.increment_shop_counter(uuid, text) SECURITY DEFINER;
ALTER FUNCTION public.increment_store_counter(uuid, text) SECURITY DEFINER;

REVOKE EXECUTE ON FUNCTION private.bump_public_counter(text, uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION private.bump_public_ad_counter(uuid, text)
  FROM PUBLIC, anon, authenticated;

-- API roles should not be able to resolve private objects directly.
-- SECURITY DEFINER wrappers execute with their owner's schema privileges.
REVOKE USAGE ON SCHEMA private FROM anon;

COMMIT;
