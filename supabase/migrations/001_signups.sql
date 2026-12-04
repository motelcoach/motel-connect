-- Motel Connect: waitlist / early signup capture
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query)

create table if not exists public.signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('manager', 'owner')),
  created_at timestamptz not null default now(),
  constraint signups_email_role_unique unique (email, role)
);

create index if not exists signups_created_at_idx on public.signups (created_at desc);
create index if not exists signups_role_idx on public.signups (role);

alter table public.signups enable row level security;

-- Allow public waitlist inserts from the anon key (server action / form)
drop policy if exists "Allow public signup inserts" on public.signups;
create policy "Allow public signup inserts"
  on public.signups
  for insert
  to anon, authenticated
  with check (role in ('manager', 'owner'));

-- No public reads — view rows in Dashboard → Table Editor, or add auth later
