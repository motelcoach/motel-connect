-- Specialists join with the same email link as owners and managers.
-- Run in the Supabase SQL editor after 001–022.

alter table public.signups drop constraint if exists signups_role_check;

alter table public.signups
  add constraint signups_role_check
  check (role in ('manager', 'owner', 'specialist'));

drop policy if exists "Allow public signup inserts" on public.signups;
create policy "Allow public signup inserts"
  on public.signups
  for insert
  to anon, authenticated
  with check (role in ('manager', 'owner', 'specialist'));

drop policy if exists "Allow public signup updates" on public.signups;
create policy "Allow public signup updates"
  on public.signups
  for update
  to anon, authenticated
  using (true)
  with check (role in ('manager', 'owner', 'specialist'));

create table if not exists public.specialist_profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  practice text not null check (
    practice in (
      'accounts',
      'marketer',
      'motel_broker',
      'finance_broker',
      'revenue_manager',
      'coach',
      'pms_provider',
      'channel_manager'
    )
  ),
  business_name text not null,
  abn text,
  states text[] not null default '{}',
  helps text not null check (helps in ('owners', 'managers', 'both')),
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.specialist_profiles enable row level security;

drop policy if exists "Specialists read own profile" on public.specialist_profiles;
create policy "Specialists read own profile"
  on public.specialist_profiles
  for select
  to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "Specialists insert own profile" on public.specialist_profiles;
create policy "Specialists insert own profile"
  on public.specialist_profiles
  for insert
  to authenticated
  with check (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "Specialists update own profile" on public.specialist_profiles;
create policy "Specialists update own profile"
  on public.specialist_profiles
  for update
  to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  with check (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
