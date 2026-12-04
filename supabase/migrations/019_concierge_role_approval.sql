-- Concierge role drafts, claimable owner profiles, and skill requirements.
-- Run in the Supabase SQL editor after 018.

alter table public.owner_profiles
  alter column user_id drop not null;

create unique index if not exists owner_profiles_email_lower_key
  on public.owner_profiles (lower(email));

alter table public.owner_openings
  add column if not exists approval_status text not null default 'approved_live',
  add column if not exists approval_token uuid unique default gen_random_uuid(),
  add column if not exists client_email text,
  add column if not exists client_name text,
  add column if not exists approved_at timestamptz,
  add column if not exists created_by_admin boolean not null default false,
  add column if not exists computer_required text[] not null default '{}',
  add column if not exists marketing_required text[] not null default '{}';

alter table public.owner_openings drop constraint if exists owner_openings_approval_status_check;
alter table public.owner_openings
  add constraint owner_openings_approval_status_check
  check (approval_status in ('draft_pending_owner', 'approved_live', 'closed'));

alter table public.manager_profiles
  add column if not exists computer_skills text[] not null default '{}',
  add column if not exists marketing_skills text[] not null default '{}';

-- Managers only see roles the owner has approved.
drop policy if exists "Managers read open roles" on public.owner_openings;
create policy "Managers read open roles"
  on public.owner_openings
  for select
  to authenticated
  using (
    status = 'open'
    and approval_status = 'approved_live'
    and exists (
      select 1
      from public.signups
      where lower(email) = public.caller_email()
        and role = 'manager'
    )
    and not public.manager_blocked_from_opening(owner_id)
  );
