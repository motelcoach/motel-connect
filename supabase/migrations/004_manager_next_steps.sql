-- References, PMS testing, and owner matching
-- Run in Supabase SQL Editor after previous migrations

create table if not exists public.manager_references (
  id uuid primary key default gen_random_uuid(),
  manager_email text not null,
  owner_name text not null,
  owner_email text not null,
  motel_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists manager_references_email_idx
  on public.manager_references (manager_email);

create table if not exists public.manager_pms_tests (
  id uuid primary key default gen_random_uuid(),
  manager_email text not null,
  system text not null,
  score integer not null default 0 check (score >= 0 and score <= 100),
  status text not null default 'passed'
    check (status in ('not_started', 'in_progress', 'passed', 'failed')),
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz not null default now()
);

create index if not exists manager_pms_tests_email_idx
  on public.manager_pms_tests (manager_email);

create table if not exists public.manager_matching (
  id uuid primary key default gen_random_uuid(),
  manager_email text not null unique,
  status text not null default 'paused'
    check (status in ('ready', 'paused', 'matched')),
  preferred_locations text[] not null default '{}',
  notes text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.manager_references enable row level security;
alter table public.manager_pms_tests enable row level security;
alter table public.manager_matching enable row level security;

-- Testing policies (open). Lock down with auth before production.
drop policy if exists "Allow manager references all" on public.manager_references;
create policy "Allow manager references all"
  on public.manager_references
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow manager pms tests all" on public.manager_pms_tests;
create policy "Allow manager pms tests all"
  on public.manager_pms_tests
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow manager matching all" on public.manager_matching;
create policy "Allow manager matching all"
  on public.manager_matching
  for all
  to anon, authenticated
  using (true)
  with check (true);
