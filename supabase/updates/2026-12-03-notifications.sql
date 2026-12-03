-- Dec 3, 2026 update: notification center.
-- Safe to run more than once.

-- ---------- Notification center: every notification you've been sent, to look back at ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade, -- who it's for
  kind text not null default 'other', -- note | crew | request | reply | update
  title text not null,
  body text not null default '',
  url text,
  from_user uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "own read" on public.notifications;
create policy "own read" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "own mark" on public.notifications;
create policy "own mark" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own clear" on public.notifications;
create policy "own clear" on public.notifications for delete using (user_id = auth.uid());
grant select, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

-- The app owner announces an update to everyone (or one person). notify-crew pushes it.
create or replace function public.announce(p_title text, p_body text, p_url text, p_target uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Only the app owner can announce updates'; end if;
  insert into notifications (user_id, kind, title, body, url)
    select u.id, 'update', p_title, coalesce(p_body, ''), p_url from auth.users u where p_target is null or u.id = p_target;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function public.announce(text, text, text, uuid) to authenticated;

-- ---------- Food: ingredient list and processing level, for ingredient warnings ----------
alter table public.foods
  add column if not exists ingredients text,
  add column if not exists nova smallint,
  add column if not exists additives text[];

notify pgrst, 'reload schema';
