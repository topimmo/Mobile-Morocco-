-- Restrict profile.user_type to the five account types supported by the UI.
-- NULL is retained for legacy profiles that have not yet selected an account type.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_user_type_check'
  ) then
    alter table public.profiles
      add constraint profiles_user_type_check
      check (user_type is null or user_type in
        ('repair_shop','seller','technician','advertiser','visitor'));
  end if;
end
$$;
