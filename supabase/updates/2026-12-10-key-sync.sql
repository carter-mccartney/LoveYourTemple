-- Dec 10, 2026 update: your API keys on all your devices. Safe to run more than once.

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

notify pgrst, 'reload schema';
