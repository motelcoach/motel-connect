-- Owner vouch links. Only the service role can change a reference status.
-- Run in the Supabase SQL editor after 001–005.

alter table public.manager_references
  add column if not exists token uuid not null default gen_random_uuid();

create unique index if not exists manager_references_token_idx
  on public.manager_references (token);

drop policy if exists "Allow manager references all" on public.manager_references;

drop policy if exists "Managers insert own references" on public.manager_references;
create policy "Managers insert own references"
  on public.manager_references
  for insert
  to authenticated
  with check (
    lower(manager_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Managers read own references" on public.manager_references;
create policy "Managers read own references"
  on public.manager_references
  for select
  to authenticated
  using (
    lower(manager_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
