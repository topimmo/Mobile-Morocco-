-- Ensure self-created profile rows cannot combine a low-privilege account type
-- with a more privileged legacy role. The five public account types remain
-- selectable; the legacy role is always derived from user_type on INSERT.
-- This is additive and must be tested on a non-production database first.

create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_user_type text;
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_user_type := lower(trim(coalesce(new.user_type, '')));
    if v_user_type not in (
      'repair_shop',
      'seller',
      'technician',
      'advertiser',
      'visitor'
    ) then
      v_user_type := 'visitor';
    end if;

    new.user_type := v_user_type;
    new.role := case
      when v_user_type = 'technician' then 'agent'
      when v_user_type in ('repair_shop', 'seller') then 'merchant'
      else 'user'
    end;

    -- Public clients can never grant themselves administrative, verification,
    -- activation, or paid-subscription privileges during profile creation.
    new.is_admin := false;
    new.is_verified := false;
    new.is_active := true;
    new.subscription_type := 'free';
  elsif not public.is_admin() then
    -- Preserve all authorization and account-state fields on self-updates.
    new.role := old.role;
    new.user_type := old.user_type;
    new.is_admin := old.is_admin;
    new.is_verified := old.is_verified;
    new.subscription_type := old.subscription_type;

    -- Suspended accounts cannot reactivate themselves. Active users may
    -- deactivate their own account, but cannot change any other privilege.
    if old.is_active is not true then
      new.is_active := old.is_active;
    end if;
  end if;

  return new;
end
$function$;

comment on function public.guard_profile_privileges() is
  'Derives legacy authorization role from the five public account types and blocks client-side privilege assignment.';
