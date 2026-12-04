-- Add an optional neighborhood to each user profile.
-- Nullable so existing accounts and profiles without a selected location remain valid.

alter table public.profiles
  add column if not exists neighborhood_id uuid;

alter table public.profiles
  add constraint profiles_neighborhood_id_fkey
  foreign key (neighborhood_id)
  references public.neighborhoods (id)
  on delete set null;

create index if not exists profiles_neighborhood_id_idx
  on public.profiles (neighborhood_id);
