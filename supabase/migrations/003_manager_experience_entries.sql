-- Add motel experience entries to manager profiles
-- Run in Supabase SQL Editor

alter table public.manager_profiles
  add column if not exists experience_entries jsonb not null default '[]'::jsonb;
