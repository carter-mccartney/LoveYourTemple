-- LoveYourTemple database schema for Supabase (Postgres).
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Safe to re-run: everything is "if not exists" / "or replace".
--
-- Model:
--   profiles            one row per person (display name, sharing choices, app settings)
--   exercise_sets       every set: the all-day push-up habit (workout_id null) and lift sets
--   workouts            lift / walk / run / video-class sessions
--   goals               the old GoalTracker sheet
--   foods               each person's saved foods ("My foods")
--   food_logs           what was eaten, with nutrients copied in
--   measurements        weight and tape measurements (private to you)
--   reminders           "next set due" time, for push reminders when the app is closed
--   crews, crew_members small groups that can see each other's progress
--   push_subscriptions  devices to notify when a crewmate logs a set
--
-- Privacy rule: you can only WRITE your own rows. You can READ another person's
-- rows only if you share a crew AND they've chosen to share that kind of data
-- (push-up sets always; workouts by default; food only if they turn it on).

-- ---------- Tables ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  share_workouts boolean not null default true,
  share_food boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists share_workouts boolean not null default true;
alter table public.profiles add column if not exists share_food boolean not null default false;
alter table public.profiles add column if not exists share_bible boolean not null default false;

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('lift', 'walk', 'run', 'class', 'other')),
  title text not null default '',
  focus text[] not null default '{}',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_s integer,
  distance_m numeric,
  avg_speed_mps numeric,
  max_speed_mps numeric,
  route jsonb,
  link text not null default '',
  calories integer,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists workouts_user_time on public.workouts (user_id, started_at desc);

create table if not exists public.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  performed_at timestamptz not null default now(),
  exercise text not null,
  reps integer not null check (reps >= 0),
  notes text not null default '',
  workout_id uuid references public.workouts(id) on delete cascade,
  weight numeric,
  equipment text,
  seconds integer,
  created_at timestamptz not null default now()
);
-- Upgrades from v0.1 of this schema:
alter table public.exercise_sets add column if not exists workout_id uuid references public.workouts(id) on delete cascade;
alter table public.exercise_sets add column if not exists weight numeric;
alter table public.exercise_sets add column if not exists equipment text;
alter table public.exercise_sets add column if not exists seconds integer;
alter table public.exercise_sets drop constraint if exists exercise_sets_reps_check;
alter table public.exercise_sets add constraint exercise_sets_reps_check check (reps >= 0);
create index if not exists exercise_sets_user_time on public.exercise_sets (user_id, performed_at desc);
create index if not exists exercise_sets_workout on public.exercise_sets (workout_id);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_date date not null,
  exercise text,
  target integer,
  title text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists goals_user_date on public.goals (user_id, goal_date);

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  brand text not null default '',
  barcode text not null default '',
  serving_g numeric not null default 100,
  serving_label text not null default '100 g',
  per100 jsonb not null,
  source text not null default 'manual',
  nutriscore text not null default '',
  image_url text not null default '',
  favorite boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists foods_user on public.foods (user_id);

create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  eaten_at timestamptz not null default now(),
  meal text not null default 'snack',
  food_id uuid references public.foods(id) on delete set null,
  name text not null,
  grams numeric not null,
  servings numeric not null default 1,
  serving_label text not null default '',
  totals jsonb not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists food_logs_user_time on public.food_logs (user_id, eaten_at desc);

create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_lb numeric,
  height_in numeric,
  waist_in numeric,
  belt_in numeric,
  chest_in numeric,
  arm_in numeric,
  thigh_in numeric,
  calf_in numeric,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists measurements_user_time on public.measurements (user_id, measured_at desc);

-- One row per person: when their rest timer ends. send-reminders pushes it, then marks it sent.
create table if not exists public.reminders (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  due_at timestamptz not null,
  body text not null default '',
  sent boolean not null default false
);
-- Repeat reminders ("still time for your next set") and the notification's "Log 40" button.
alter table public.reminders
  add column if not exists exercise text,
  add column if not exists reps int,
  add column if not exists repeat_min int not null default 0,
  add column if not exists max_sends int not null default 1,
  add column if not exists sent_count int not null default 0,
  add column if not exists last_sent_at timestamptz;
create index if not exists reminders_due on public.reminders (due_at) where not sent;

create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.crew_members (
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ---------- Helpers ----------

-- Profile row is created automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- True when the signed-in user and `other` are in at least one crew together (or are the same person).
-- security definer so it can read crew_members without tripping that table's own policy.
create or replace function public.shares_crew(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other = auth.uid() or exists (
    select 1 from crew_members a join crew_members b using (crew_id)
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- shares_crew + the owner has opted in to sharing that kind of data.
create or replace function public.can_see(owner uuid, what text) returns boolean
language sql stable security definer set search_path = public as $$
  select owner = auth.uid() or (
    public.shares_crew(owner) and exists (
      select 1 from profiles p where p.id = owner
        and case what when 'workouts' then p.share_workouts when 'food' then p.share_food when 'bible' then p.share_bible else true end
    )
  );
$$;

create or replace function public.is_crew_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = c and user_id = auth.uid());
$$;

-- Create a crew and join it in one step. Returns the crew (with its invite code).
create or replace function public.create_crew(crew_name text) returns public.crews
language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  insert into crews (name, created_by) values (crew_name, auth.uid()) returning * into c;
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

-- Join a crew with the 6-character code a friend sends you.
create or replace function public.join_crew(code text) returns public.crews
language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  select * into c from crews where invite_code = upper(trim(code));
  if c.id is null then raise exception 'No crew with that code'; end if;
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- ---------- Row-level security ----------

alter table public.profiles enable row level security;
alter table public.exercise_sets enable row level security;
alter table public.workouts enable row level security;
alter table public.goals enable row level security;
alter table public.foods enable row level security;
alter table public.food_logs enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.measurements enable row level security;
alter table public.reminders enable row level security;

drop policy if exists "read own or crew" on public.profiles;
create policy "read own or crew" on public.profiles for select using (public.shares_crew(id));
drop policy if exists "write own" on public.profiles;
create policy "write own" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

-- Workout sets are visible only if workouts are shared; habit sets always are.
drop policy if exists "read own or crew" on public.exercise_sets;
create policy "read own or crew" on public.exercise_sets for select
  using (case when workout_id is null then public.shares_crew(user_id) else public.can_see(user_id, 'workouts') end);
drop policy if exists "write own" on public.exercise_sets;
create policy "write own" on public.exercise_sets for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "read own or crew" on public.workouts;
create policy "read own or crew" on public.workouts for select using (public.can_see(user_id, 'workouts'));
drop policy if exists "write own" on public.workouts;
create policy "write own" on public.workouts for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "read own or crew" on public.goals;
create policy "read own or crew" on public.goals for select using (public.shares_crew(user_id));
drop policy if exists "write own" on public.goals;
create policy "write own" on public.goals for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "read own or crew" on public.foods;
create policy "read own or crew" on public.foods for select using (public.can_see(user_id, 'food'));
drop policy if exists "write own" on public.foods;
create policy "write own" on public.foods for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "read own or crew" on public.food_logs;
create policy "read own or crew" on public.food_logs for select using (public.can_see(user_id, 'food'));
drop policy if exists "write own" on public.food_logs;
create policy "write own" on public.food_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "members read" on public.crews;
create policy "members read" on public.crews for select using (public.is_crew_member(id));
drop policy if exists "creator updates" on public.crews;
create policy "creator updates" on public.crews for update using (created_by = auth.uid());

drop policy if exists "members read" on public.crew_members;
create policy "members read" on public.crew_members for select using (public.is_crew_member(crew_id));
drop policy if exists "leave crew" on public.crew_members;
create policy "leave crew" on public.crew_members for delete using (user_id = auth.uid());

-- Body measurements are private: only you can read or write them.
drop policy if exists "own only" on public.measurements;
create policy "own only" on public.measurements for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own only" on public.reminders;
create policy "own only" on public.reminders for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Only you manage your devices; the notify-crew function reads them with the service key.
drop policy if exists "own devices" on public.push_subscriptions;
create policy "own devices" on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Bible reading, memory verses, other books ----------
-- Private to you for now (no crew sharing). Safe to re-run.
create table if not exists public.bible_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  book smallint not null check (book between 1 and 66),
  chapter smallint not null,
  verse smallint,
  end_chapter smallint not null,
  end_verse smallint,
  minutes int,
  kind text not null default 'read',
  track text,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists bible_reads_user on public.bible_reads (user_id, read_at desc);
alter table public.bible_reads add column if not exists version text; -- which Bible version was read

create table if not exists public.memory_verses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book smallint not null,
  chapter smallint not null,
  verse smallint not null,
  end_verse smallint,
  version text not null,
  text text not null,
  added_at timestamptz not null default now(),
  box smallint not null default 0,
  due date not null default current_date,
  reviews int not null default 0,
  correct int not null default 0,
  last_result text,
  created_at timestamptz not null default now()
);

create table if not exists public.reading_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  author text not null default '',
  total int not null,
  unit text not null default 'pages',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.book_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  book_id uuid not null references public.reading_books(id) on delete cascade,
  read_at timestamptz not null default now(),
  position int not null,
  minutes int,
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.bible_reads enable row level security;
alter table public.memory_verses enable row level security;
alter table public.reading_books enable row level security;
alter table public.book_reads enable row level security;
drop policy if exists "own only" on public.bible_reads;
create policy "own only" on public.bible_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own only" on public.memory_verses;
create policy "own only" on public.memory_verses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own only" on public.reading_books;
create policy "own only" on public.reading_books for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own only" on public.book_reads;
create policy "own only" on public.book_reads for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.bible_reads, public.memory_verses, public.reading_books, public.book_reads to authenticated;

-- ---------- Table access for signed-in users ----------
-- Newer Supabase projects don't expose SQL-created tables to the API automatically.
-- Signed-in users ("authenticated") get table access; the policies above still decide
-- which rows. Signed-out visitors ("anon") get nothing — the app requires sign-in.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.exercise_sets, public.workouts, public.goals, public.foods, public.food_logs,
  public.measurements, public.reminders, public.crews, public.crew_members, public.push_subscriptions
  to authenticated;
grant execute on function
  public.shares_crew(uuid), public.can_see(uuid, text), public.is_crew_member(uuid),
  public.create_crew(text), public.join_crew(text)
  to authenticated;
revoke execute on function public.create_crew(text), public.join_crew(text) from anon, public;
-- The server functions (send-reminders, notify-crew) use the service role. It skips the
-- row policies but still needs table access, which newer projects don't grant by default.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;

-- ---------- Realtime (in-app crew alerts) ----------
-- Realtime respects the policies above, so you only hear about crewmates.
alter table public.workouts replica identity full; -- lets the app see that ended_at just changed
do $$ begin
  alter publication supabase_realtime add table public.exercise_sets;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.workouts;
exception when duplicate_object then null; end $$;

-- ---------- Rest timer shared by your devices ----------
-- Start a rest timer on the computer and your phone shows the same countdown, live.
alter table public.reminders add column if not exists started_at timestamptz;
do $$ begin
  alter publication supabase_realtime add table public.reminders;
exception when duplicate_object then null; end $$;
-- "Rest timer started" push to your iPhone, so its Clock timer can start too.
alter table public.reminders
  add column if not exists announce boolean not null default false,
  add column if not exists from_endpoint text;
alter table public.push_subscriptions add column if not exists timer_start boolean not null default false;
-- Timer notifications: changes made on another device, and the countdown ("10 min left").
alter table public.push_subscriptions
  add column if not exists timer_updates boolean not null default false,
  add column if not exists timer_countdown boolean not null default false;
alter table public.reminders add column if not exists countdown_last int;
create table if not exists public.timer_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('start', 'add', 'stop')),
  due_at timestamptz,
  minutes numeric,
  from_endpoint text,
  created_at timestamptz not null default now()
);
alter table public.timer_events enable row level security;
drop policy if exists "add own" on public.timer_events;
create policy "add own" on public.timer_events for insert with check (user_id = auth.uid());
grant insert on public.timer_events to authenticated;
grant select, insert, update, delete on public.timer_events to service_role;

-- ---------- Bible Challenge answers (your history on all your devices) ----------
create table if not exists public.quiz_answers (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  answered_at timestamptz not null default now(),
  cat text not null,
  prompt text not null,
  quote text,
  given text not null,
  answer text not null,
  grade text not null,
  ref text,
  explain text,
  link text
);
create index if not exists quiz_answers_user on public.quiz_answers (user_id, answered_at desc);
alter table public.quiz_answers enable row level security;
drop policy if exists "own only" on public.quiz_answers;
create policy "own only" on public.quiz_answers for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.quiz_answers to authenticated, service_role;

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
-- Notes about push-ups and workouts too (shown on the Crew screen).
alter table public.encouragements add column if not exists topic text not null default 'bible';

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

-- ---------- Rest-timer push reminders (optional) ----------
-- After deploying supabase/functions/send-reminders, schedule it every minute.
-- Run this separately, with your project ref and the WEBHOOK_SECRET you chose:
--
--   create extension if not exists pg_cron;
--   create extension if not exists pg_net;
--   select cron.schedule('send-reminders', '* * * * *', $$
--     select net.http_post(
--       url := 'https://<project-ref>.supabase.co/functions/v1/send-reminders',
--       headers := '{"x-webhook-secret": "<WEBHOOK_SECRET>"}'::jsonb
--     );
--   $$);
