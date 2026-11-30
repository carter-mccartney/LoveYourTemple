-- Nov 30, 2026 update: encouragement notes for push-ups and workouts (shown on the Crew screen).
-- Run after the Nov 29 update. Safe to run more than once.
alter table public.encouragements add column if not exists topic text not null default 'bible';
