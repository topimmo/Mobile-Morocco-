-- Prevent users from changing their own verification or activation state.
-- The live database migration is already recorded as 20261214204016; this file
-- restores the corresponding source migration so repository history stays reproducible.
BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.id THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.user_type IS DISTINCT FROM OLD.user_type
       OR NEW.is_admin IS DISTINCT FROM OLD.is_admin
       OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Account type, verification and account status cannot be changed by the account owner'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END
$function$;

COMMIT;
