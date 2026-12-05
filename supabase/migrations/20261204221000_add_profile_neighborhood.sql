-- Add an optional neighborhood to each user profile.
-- Nullable so existing accounts and profiles without a selected location remain valid.

alter table public.profiles
  add column if not exists neighborhood_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_neighborhood_id_fkey'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_neighborhood_id_fkey
      foreign key (neighborhood_id)
      references public.neighborhoods (id)
      on delete set null;
  end if;
end
$$;

create index if not exists profiles_neighborhood_id_idx
  on public.profiles (neighborhood_id);
