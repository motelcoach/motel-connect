-- Acquisition tracking on signups, plus the policies magic-link auth needs.
-- Run in the Supabase SQL editor after 001–004.

alter table public.signups
  add column if not exists acquisition_code text;

drop policy if exists "Allow public signup updates" on public.signups;
create policy "Allow public signup updates"
  on public.signups
  for update
  to anon, authenticated
  using (true)
  with check (role in ('manager', 'owner'));

drop policy if exists "Users read own signups" on public.signups;
create policy "Users read own signups"
  on public.signups
  for select
  to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
