-- Preserve the five account types shown in the Mobile Morocco registration UI.
-- The legacy role column remains a coarse authorization role:
-- technician -> agent, repair_shop/seller -> merchant, advertiser/visitor -> user.
-- Admin is never assignable through public signup metadata.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_user_type text;
  v_role text;
  v_city uuid;
  v_city_text text := lower(trim(coalesce(new.raw_user_meta_data->>'city', '')));
  v_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'display_name'), '')
  );
begin
  v_user_type := lower(trim(coalesce(new.raw_user_meta_data->>'user_type', '')));
  if v_user_type not in ('repair_shop','seller','technician','advertiser','visitor') then
    case lower(trim(coalesce(new.raw_user_meta_data->>'role', '')))
      when 'agent' then v_user_type := 'technician';
      when 'merchant' then v_user_type := 'seller';
      else v_user_type := 'visitor';
    end case;
  end if;

  v_role := case
    when v_user_type = 'technician' then 'agent'
    when v_user_type in ('repair_shop','seller') then 'merchant'
    else 'user'
  end;

  if v_city_text <> '' then
    select c.id into v_city
    from public.cities c
    where lower(c.name_fr) = v_city_text or c.slug = v_city_text
    limit 1;
  end if;

  insert into public.profiles (
    id, email, role, full_name, display_name, phone, whatsapp,
    shop_name, description, user_type, city, city_id, created_at, updated_at
  )
  values (
    new.id, new.email, v_role,
    left(v_name, 120), left(v_name, 120),
    left(nullif(trim(new.raw_user_meta_data->>'phone'), ''), 30),
    left(nullif(trim(new.raw_user_meta_data->>'whatsapp'), ''), 30),
    left(nullif(trim(new.raw_user_meta_data->>'shop_name'), ''), 120),
    left(nullif(trim(new.raw_user_meta_data->>'description'), ''), 1000),
    v_user_type,
    left(nullif(trim(new.raw_user_meta_data->>'city'), ''), 80),
    v_city, now(), now()
  )
  on conflict (id) do nothing;

  return new;
end
$function$;

-- Users may edit profile details, but cannot change their own role,
-- account type, or administrator status.
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (
  id = (select auth.uid())
  and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
  and user_type is not distinct from
      (select p.user_type from public.profiles p where p.id = (select auth.uid()))
  and is_admin = (select p.is_admin from public.profiles p where p.id = (select auth.uid()))
);
