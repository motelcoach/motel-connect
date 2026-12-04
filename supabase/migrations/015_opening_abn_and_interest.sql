-- Role posts need an ABN for blocklist checks, and a manager can
-- share their profile with the owner of one role.
-- Run in the Supabase SQL editor after 013.

alter table public.owner_openings
  add column if not exists open_to_first_role boolean not null default true;

alter table public.unmask_requests
  add column if not exists opening_id uuid references public.owner_openings (id) on delete set null;

create index if not exists unmask_requests_manager_owner_idx
  on public.unmask_requests (manager_id, owner_id, created_at desc);
