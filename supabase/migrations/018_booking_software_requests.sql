-- Owners can ask for a booking system that is not on the list.
-- An admin approves it before managers can select it.
-- Run in the Supabase SQL editor after 017.

create table if not exists public.booking_software_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  requester_email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists booking_software_requests_name_key
  on public.booking_software_requests (lower(name));

alter table public.booking_software_requests enable row level security;
