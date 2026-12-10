-- Every database update since Nov 29, 2026 in one go. Safe to run more than once —
-- if you're not sure what you've already run, just run this whole file.
-- Supabase → SQL Editor → New query → paste → Run.

-- Nov 29, 2026 update: Bible log version, Bible together (sharing + encouragements), help requests.
-- Paste all of this into Supabase → SQL Editor → New query → Run. Safe to run more than once.

alter table public.bible_reads add column if not exists version text; -- which Bible version was read

-- ---------- Bible together: share with your crew, encourage each other ----------
-- Off until you turn it on (Bible → Together). Safe to re-run.
alter table public.profiles add column if not exists share_bible boolean not null default false;
create or replace function public.can_see(owner uuid, what text) returns boolean
language sql stable security definer set search_path = public as $$
  select owner = auth.uid() or (
    public.shares_crew(owner) and exists (
      select 1 from profiles p where p.id = owner
        and case what when 'workouts' then p.share_workouts when 'food' then p.share_food when 'bible' then p.share_bible else true end
    )
  );
$$;
drop policy if exists "crew reads" on public.bible_reads;
create policy "crew reads" on public.bible_reads for select using (public.can_see(user_id, 'bible'));
drop policy if exists "crew reads" on public.memory_verses;
create policy "crew reads" on public.memory_verses for select using (public.can_see(user_id, 'bible'));
drop policy if exists "crew reads" on public.quiz_answers;
create policy "crew reads" on public.quiz_answers for select using (public.can_see(user_id, 'bible'));

-- "Read with me today?" — a note (and maybe a passage) sent to a crewmate.
create table if not exists public.encouragements (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  message text not null default '',
  ref text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists encouragements_to on public.encouragements (to_user, created_at desc);
alter table public.encouragements enable row level security;
drop policy if exists "send to crew" on public.encouragements;
create policy "send to crew" on public.encouragements for insert
  with check (from_user = auth.uid() and to_user <> auth.uid() and public.shares_crew(to_user));
drop policy if exists "sender or receiver" on public.encouragements;
create policy "sender or receiver" on public.encouragements for select using (to_user = auth.uid() or from_user = auth.uid());
drop policy if exists "receiver marks read" on public.encouragements;
create policy "receiver marks read" on public.encouragements for update using (to_user = auth.uid()) with check (to_user = auth.uid());
drop policy if exists "either deletes" on public.encouragements;
create policy "either deletes" on public.encouragements for delete using (to_user = auth.uid() or from_user = auth.uid());
grant select, insert, update, delete on public.encouragements to authenticated, service_role;
do $$ begin
  alter publication supabase_realtime add table public.encouragements;
exception when duplicate_object then null; end $$;

-- ---------- Help requests: questions, ideas, problem reports ----------
-- The app owner sees them all. Make yourself the owner once (your sign-in email):
--   insert into public.app_admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.app_admins enable row level security;
drop policy if exists "see self" on public.app_admins;
create policy "see self" on public.app_admins for select using (user_id = auth.uid());
grant select on public.app_admins to authenticated;
grant select, insert, update, delete on public.app_admins to service_role;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('idea', 'question', 'problem')),
  message text not null default '',
  page text,
  screenshot text, -- path in the "feedback" storage bucket
  audio text,
  device text,
  app_version text,
  status text not null default 'new',
  reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "send own" on public.feedback;
create policy "send own" on public.feedback for insert with check (user_id = auth.uid());
drop policy if exists "own or owner reads" on public.feedback;
create policy "own or owner reads" on public.feedback for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "owner answers" on public.feedback;
create policy "owner answers" on public.feedback for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "own or owner deletes" on public.feedback;
create policy "own or owner deletes" on public.feedback for delete using (user_id = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.feedback to authenticated, service_role;

-- Screenshots and voice notes: private files, each person in their own folder.
insert into storage.buckets (id, name, public) values ('feedback', 'feedback', false) on conflict (id) do nothing;
drop policy if exists "feedback upload own" on storage.objects;
create policy "feedback upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "feedback read own or owner" on storage.objects;
create policy "feedback read own or owner" on storage.objects for select to authenticated
  using (bucket_id = 'feedback' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "feedback delete own or owner" on storage.objects;
create policy "feedback delete own or owner" on storage.objects for delete to authenticated
  using (bucket_id = 'feedback' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));


-- Nov 30, 2026 update: encouragement notes for push-ups and workouts (shown on the Crew screen).
-- Run after the Nov 29 update. Safe to run more than once.
alter table public.encouragements add column if not exists topic text not null default 'bible';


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

-- ---------- Your API keys on all your devices (ESV, NLT, api.bible, USDA) ----------
-- Private: only you can read your row (unlike profile settings, which crewmates can see).
create table if not exists public.private_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  keys jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.private_settings enable row level security;
drop policy if exists "own only" on public.private_settings;
create policy "own only" on public.private_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.private_settings to authenticated, service_role;

-- Make the API notice the new tables and columns right away.
-- ---------- Food: ingredient list and processing level, for ingredient warnings ----------
alter table public.foods
  add column if not exists ingredients text,
  add column if not exists nova smallint,
  add column if not exists additives text[];

notify pgrst, 'reload schema';
