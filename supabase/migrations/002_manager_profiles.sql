-- Motel Connect: manager profile for onboarding / testing
-- Run in Supabase SQL Editor after 001_signups.sql

create table if not exists public.manager_profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  phone text,
  location text not null,
  visibility text not null check (visibility in ('public', 'private')),
  seeking_permanent boolean not null default false,
  seeking_couple boolean not null default false,
  seeking_relief boolean not null default false,
  years_experience integer not null default 0 check (years_experience >= 0),
  rooms_managed integer check (rooms_managed is null or rooms_managed >= 0),
  pms_systems text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists manager_profiles_visibility_idx
  on public.manager_profiles (visibility);

create index if not exists manager_profiles_updated_at_idx
  on public.manager_profiles (updated_at desc);

alter table public.manager_profiles enable row level security;

-- Testing policies (open). Lock down with auth before production.
drop policy if exists "Allow manager profile inserts" on public.manager_profiles;
create policy "Allow manager profile inserts"
  on public.manager_profiles
  for insert
  to anon, authenticated
  with check (visibility in ('public', 'private'));

drop policy if exists "Allow manager profile updates" on public.manager_profiles;
create policy "Allow manager profile updates"
  on public.manager_profiles
  for update
  to anon, authenticated
  using (true)
  with check (visibility in ('public', 'private'));

drop policy if exists "Allow manager profile reads" on public.manager_profiles;
create policy "Allow manager profile reads"
  on public.manager_profiles
  for select
  to anon, authenticated
  using (true);
