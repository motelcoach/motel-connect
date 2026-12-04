-- Lets the founder console retire a 2:00 AM scenario without deleting it.
-- Run in the Supabase SQL editor after 010.

alter table public.crisis_prompts
  add column if not exists active boolean not null default true;
