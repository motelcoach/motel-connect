-- Owners can post a role. Matching managers are emailed from the app.
-- Run in the Supabase SQL editor after 012.

create table if not exists public.owner_openings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owner_profiles (id) on delete cascade,
  motel_name text not null,
  role_type text not null
    check (role_type in ('permanent', 'couple', 'relief')),
  location text not null,
  booking_system text,
  summary text not null,
  live_in boolean not null default false,
  status text not null default 'open'
    check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists owner_openings_owner_idx
  on public.owner_openings (owner_id, created_at desc);

create table if not exists public.opening_emails (
  id uuid primary key default gen_random_uuid(),
  opening_id uuid not null references public.owner_openings (id) on delete cascade,
  manager_id uuid not null references public.manager_profiles (id) on delete cascade,
  sent_at timestamptz not null default now(),
  unique (opening_id, manager_id)
);

alter table public.owner_openings enable row level security;
alter table public.opening_emails enable row level security;

create or replace function public.manager_blocked_from_opening(opening_owner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.owner_profiles owner
    join public.manager_profiles manager
      on manager.user_id = auth.uid()
      or lower(manager.email) = public.caller_email()
    join public.manager_blocklists block
      on block.manager_id = manager.id
    where owner.id = opening_owner_id
      and owner.abn is not null
      and block.blocked_abn is not null
      and regexp_replace(owner.abn, '\s', '', 'g')
        = regexp_replace(block.blocked_abn, '\s', '', 'g')
  );
$$;

drop policy if exists "Owners manage own openings" on public.owner_openings;
create policy "Owners manage own openings"
  on public.owner_openings
  for all
  to authenticated
  using (
    owner_id in (
      select id from public.owner_profiles where user_id = auth.uid()
    )
  )
  with check (
    owner_id in (
      select id from public.owner_profiles where user_id = auth.uid()
    )
  );

drop policy if exists "Managers read open roles" on public.owner_openings;
create policy "Managers read open roles"
  on public.owner_openings
  for select
  to authenticated
  using (
    status = 'open'
    and exists (
      select 1
      from public.signups
      where lower(email) = public.caller_email()
        and role = 'manager'
    )
    and not public.manager_blocked_from_opening(owner_id)
  );

grant select, insert, update, delete on public.owner_openings to authenticated;
grant execute on function public.manager_blocked_from_opening(uuid) to authenticated;
