create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  category text not null check (category in ('account','listing','images','messages','notifications','mobile_design','payments','other')),
  message text not null check (char_length(message) between 10 and 3000),
  screenshot_url text,
  page_url text,
  status text not null default 'new' check (status in ('new','in_progress','resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_feedback_status_created_idx
  on public.user_feedback (status, created_at desc);

alter table public.user_feedback enable row level security;

drop policy if exists user_feedback_public_insert on public.user_feedback;
create policy user_feedback_public_insert
  on public.user_feedback for insert to anon, authenticated
  with check (
    (user_id is null and auth.uid() is null)
    or (user_id is null and auth.uid() is not null)
    or user_id = auth.uid()
  );

drop policy if exists user_feedback_admin_read on public.user_feedback;
create policy user_feedback_admin_read
  on public.user_feedback for select to authenticated
  using (is_admin());

drop policy if exists user_feedback_admin_update on public.user_feedback;
create policy user_feedback_admin_update
  on public.user_feedback for update to authenticated
  using (is_admin())
  with check (is_admin());

grant insert on public.user_feedback to anon, authenticated;
grant select, update on public.user_feedback to authenticated;
