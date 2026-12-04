-- Hardened trust, owner vouch fields, blocklists, and private document buckets.
-- Run in the Supabase SQL editor after 001–006.
-- 002_manager_profiles.sql already exists, so this file is 007.
-- Existing query column lists are unchanged. New columns all have defaults or are nullable.
-- manager_references.token stays the uuid issued in 006 (gen_random_uuid()).

-- ---------------------------------------------------------------------------
-- Duration parsing. "18 months" -> 1.5, "2 years" -> 2, bare numbers -> years.
-- ---------------------------------------------------------------------------

create or replace function public.duration_to_years(duration text)
returns numeric
language plpgsql
immutable
as $$
declare
  amount numeric;
begin
  if duration is null or btrim(duration) = '' then
    return 0;
  end if;

  amount := substring(duration from '([0-9]+\.?[0-9]*)')::numeric;
  if amount is null then
    return 0;
  end if;

  if duration ~* 'month' then
    return amount / 12.0;
  end if;
  if duration ~* 'week' then
    return amount / 52.0;
  end if;

  return amount;
end;
$$;

-- ---------------------------------------------------------------------------
-- Crisis prompts. Created before the profile column that points at them.
-- ---------------------------------------------------------------------------

create table if not exists public.crisis_prompts (
  id uuid primary key,
  title text not null,
  scenario text not null,
  sort_order integer not null unique
);

alter table public.crisis_prompts enable row level security;

drop policy if exists "Authenticated read crisis prompts" on public.crisis_prompts;
create policy "Authenticated read crisis prompts"
  on public.crisis_prompts
  for select
  to authenticated
  using (true);

insert into public.crisis_prompts (id, title, scenario, sort_order) values
  (
    'b1c0a001-0000-4000-8000-000000000001',
    'Burst hot water pipe',
    'It is 2:00 AM. The motel is at 100% occupancy and a hot water pipe has burst in a ground-floor room. Water is spreading into the corridor. What do you do in the next 15 minutes?',
    1
  ),
  (
    'b1c0a001-0000-4000-8000-000000000002',
    'Double-booked suite',
    'It is 2:00 AM. A couple has arrived for a prepaid suite that is already occupied, and the head housekeeper has called in sick. How do you house the guests tonight?',
    2
  ),
  (
    'b1c0a001-0000-4000-8000-000000000003',
    'Aggressive intoxicated guest',
    'It is 2:00 AM. An intoxicated guest is aggressive in the car park and refusing to return to their room or leave. Other guests are watching from their doors. What is your first response?',
    3
  ),
  (
    'b1c0a001-0000-4000-8000-000000000004',
    'Channel manager and EFTPOS outage',
    'It is 2:00 AM. The channel manager is down and the EFTPOS terminal will not connect. A late arrival needs to check in and pay. How do you take the booking and the payment?',
    4
  ),
  (
    'b1c0a001-0000-4000-8000-000000000005',
    'Cash float discrepancy',
    'It is 2:00 AM. The night audit shows the cash float is $180 short and the previous shift has left. What do you record, and who do you tell before the morning shift?',
    5
  )
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Manager profiles
-- ---------------------------------------------------------------------------

alter table public.manager_profiles
  add column if not exists user_id uuid references auth.users (id) on delete set null,
  add column if not exists partner_name text,
  add column if not exists live_in_required boolean not null default false,
  add column if not exists has_pets boolean not null default false,
  add column if not exists has_children boolean not null default false,
  add column if not exists relocation_notice text,
  add column if not exists acquisition_code text,
  add column if not exists exp_reservations_pct integer not null default 0,
  add column if not exists exp_housekeeping_pct integer not null default 0,
  add column if not exists exp_maintenance_pct integer not null default 0,
  add column if not exists exp_fb_pct integer not null default 0,
  add column if not exists multi_division_passed boolean not null default false,
  add column if not exists stripe_identity_status text not null default 'unverified',
  add column if not exists payg_doc_path text,
  add column if not exists payg_verified boolean not null default false,
  add column if not exists acic_police_doc_path text,
  add column if not exists acic_police_verified boolean not null default false,
  add column if not exists vevo_verified boolean not null default false,
  add column if not exists insurance_bondable boolean not null default false,
  add column if not exists crisis_prompt_id uuid references public.crisis_prompts (id),
  add column if not exists crisis_video_path text,
  add column if not exists vouch_score numeric not null default 0;

alter table public.manager_profiles
  drop constraint if exists manager_profiles_stripe_identity_status_check;

alter table public.manager_profiles
  add constraint manager_profiles_stripe_identity_status_check
  check (stripe_identity_status in ('unverified', 'pending', 'verified'));

create unique index if not exists manager_profiles_user_id_idx
  on public.manager_profiles (user_id)
  where user_id is not null;

update public.manager_profiles p
set years_experience = greatest(
  0,
  round(
    coalesce((
      select sum(public.duration_to_years(entry->>'duration'))
      from jsonb_array_elements(coalesce(p.experience_entries, '[]'::jsonb)) entry
    ), 0)
  )::integer
);

-- ---------------------------------------------------------------------------
-- Owners, blocklists, unmask, placements
-- ---------------------------------------------------------------------------

create table if not exists public.owner_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  motel_name text not null,
  abn text,
  suburb text,
  state text,
  room_count integer check (room_count is null or room_count >= 0),
  kyb_status text not null default 'unverified'
    check (kyb_status in ('unverified', 'pending', 'verified')),
  council_rates_doc_path text,
  stripe_identity_status text not null default 'unverified'
    check (stripe_identity_status in ('unverified', 'pending', 'verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.manager_blocklists (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.manager_profiles (id) on delete cascade,
  blocked_abn text not null,
  blocked_motel_name text,
  created_at timestamptz not null default now(),
  unique (manager_id, blocked_abn)
);

create table if not exists public.unmask_requests (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.manager_profiles (id) on delete cascade,
  owner_id uuid not null references public.owner_profiles (id) on delete cascade,
  role_offered text,
  message text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.placements (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.manager_profiles (id) on delete cascade,
  owner_id uuid not null references public.owner_profiles (id) on delete cascade,
  stripe_session_id text,
  amount_aud integer not null default 49900,
  status text not null default 'paid'
    check (status in ('paid', 'refund_requested', 'refunded')),
  hired_at timestamptz,
  guarantee_expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- References: extra vouch evidence. Token column from 006 is left as uuid.
-- ---------------------------------------------------------------------------

alter table public.manager_references
  add column if not exists motel_abn text,
  add column if not exists owner_phone text,
  add column if not exists is_generic_email boolean not null default false,
  add column if not exists abr_entity_matched boolean not null default false,
  add column if not exists sms_otp_verified boolean not null default false,
  add column if not exists q_multi_division text,
  add column if not exists q_financial_rating integer,
  add column if not exists q_week_off_trust text,
  add column if not exists weight_multiplier numeric not null default 1.0,
  add column if not exists claimed_owner_id uuid references public.owner_profiles (id) on delete set null,
  add column if not exists confirmed_at timestamptz;

update public.manager_references
set confirmed_at = coalesce(confirmed_at, updated_at)
where status = 'confirmed' and confirmed_at is null;

create or replace function public.manager_references_guard()
returns trigger
language plpgsql
as $$
begin
  new.is_generic_email := coalesce(new.owner_email, '') ~* '@(gmail\.com|googlemail\.com|yahoo\.com|yahoo\.com\.au|hotmail\.com|outlook\.com|live\.com|icloud\.com|me\.com|msn\.com|bigpond\.com|bigpond\.net\.au)$';

  if new.status = 'confirmed' and new.confirmed_at is null then
    new.confirmed_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists manager_references_guard on public.manager_references;
create trigger manager_references_guard
  before insert or update on public.manager_references
  for each row
  execute function public.manager_references_guard();

-- No authenticated or anon role may update a reference. Service role bypasses RLS.
drop policy if exists "Allow manager references all" on public.manager_references;

do $$
declare
  policy_row record;
begin
  for policy_row in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'manager_references'
      and cmd = 'UPDATE'
  loop
    execute format(
      'drop policy if exists %I on public.manager_references',
      policy_row.policyname
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.caller_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.caller_is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.signups
    where lower(email) = public.caller_email()
      and role = 'owner'
  );
$$;

create or replace function public.owner_blocked_from_manager(manager_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.manager_blocklists block
    join public.owner_profiles owner on owner.user_id = auth.uid()
    where block.manager_id = manager_profile_id
      and owner.abn is not null
      and block.blocked_abn is not null
      and regexp_replace(owner.abn, '\s', '', 'g')
        = regexp_replace(block.blocked_abn, '\s', '', 'g')
  );
$$;

create or replace function public.owner_may_see_manager_contact(manager_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and public.caller_is_owner()
    and not public.owner_blocked_from_manager(manager_profile_id)
    and exists (
      select 1
      from public.manager_profiles profile
      where profile.id = manager_profile_id
        and (
          profile.visibility = 'public'
          or exists (
            select 1
            from public.unmask_requests request
            join public.owner_profiles owner on owner.id = request.owner_id
            where request.manager_id = profile.id
              and owner.user_id = auth.uid()
              and request.status = 'approved'
          )
        )
    );
$$;

-- Assistant Manager and Receptionist histories are a first role.
-- Manager and Relief Manager histories take the GM path.
create or replace function public.manager_is_first_role(entries jsonb)
returns boolean
language sql
immutable
as $$
  select not exists (
    select 1
    from jsonb_array_elements(coalesce(entries, '[]'::jsonb)) entry
    where entry->>'role' in ('Manager', 'Relief Manager')
  );
$$;

-- Vetted: complete profile, a real owner vouch, and a passed PMS test.
-- Multi-division is required on the GM path only.
-- First-role candidates stay eligible when their time is mostly front desk.
create or replace function public.manager_vetting_status(manager_email text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (
      select 1
      from public.manager_profiles profile
      where lower(profile.email) = lower(manager_vetting_status.manager_email)
        and profile.full_name <> ''
        and profile.location <> ''
        and (
          profile.multi_division_passed
          or public.manager_is_first_role(profile.experience_entries)
        )
    )
    and exists (
      select 1
      from public.manager_references reference
      where lower(reference.manager_email) = lower(manager_vetting_status.manager_email)
        and reference.status = 'confirmed'
        and reference.token is not null
        and reference.confirmed_at is not null
    )
    and exists (
      select 1
      from public.manager_pms_tests test
      where lower(test.manager_email) = lower(manager_vetting_status.manager_email)
        and test.status = 'passed'
    )
    then 'vetted'
    else 'unvetted'
  end;
$$;

-- Verified Audit Trail / Bondable signals. These are badges, not the vetted gate.
create or replace function public.manager_audit_badges(manager_email text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'payg_verified', coalesce(profile.payg_verified, false),
    'acic_verified', coalesce(profile.acic_police_verified, false),
    'crisis_video_complete', profile.crisis_video_path is not null,
    'bondable', coalesce(profile.insurance_bondable, false)
  )
  from public.manager_profiles profile
  where lower(profile.email) = lower(manager_email);
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.owner_profiles enable row level security;
alter table public.manager_blocklists enable row level security;
alter table public.unmask_requests enable row level security;
alter table public.placements enable row level security;

drop policy if exists "Allow manager profile reads" on public.manager_profiles;
drop policy if exists "Allow manager profile inserts" on public.manager_profiles;
drop policy if exists "Allow manager profile updates" on public.manager_profiles;

drop policy if exists "Managers read own profile" on public.manager_profiles;
create policy "Managers read own profile"
  on public.manager_profiles
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or lower(email) = public.caller_email()
  );

drop policy if exists "Owners read unblocked managers" on public.manager_profiles;
create policy "Owners read unblocked managers"
  on public.manager_profiles
  for select
  to authenticated
  using (
    public.caller_is_owner()
    and not public.owner_blocked_from_manager(id)
  );

drop policy if exists "Managers insert own profile" on public.manager_profiles;
create policy "Managers insert own profile"
  on public.manager_profiles
  for insert
  to authenticated
  with check (lower(email) = public.caller_email());

drop policy if exists "Managers update own profile" on public.manager_profiles;
create policy "Managers update own profile"
  on public.manager_profiles
  for update
  to authenticated
  using (lower(email) = public.caller_email() or user_id = auth.uid())
  with check (lower(email) = public.caller_email() or user_id = auth.uid());

drop policy if exists "Owners manage own profile" on public.owner_profiles;
create policy "Owners manage own profile"
  on public.owner_profiles
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Managers manage own blocklist" on public.manager_blocklists;
create policy "Managers manage own blocklist"
  on public.manager_blocklists
  for all
  to authenticated
  using (
    manager_id in (
      select id
      from public.manager_profiles
      where user_id = auth.uid()
        or lower(email) = public.caller_email()
    )
  )
  with check (
    manager_id in (
      select id
      from public.manager_profiles
      where user_id = auth.uid()
        or lower(email) = public.caller_email()
    )
  );

drop policy if exists "Owners create unmask requests" on public.unmask_requests;
create policy "Owners create unmask requests"
  on public.unmask_requests
  for insert
  to authenticated
  with check (
    status = 'pending'
    and owner_id in (
      select id from public.owner_profiles where user_id = auth.uid()
    )
  );

drop policy if exists "Parties read unmask requests" on public.unmask_requests;
create policy "Parties read unmask requests"
  on public.unmask_requests
  for select
  to authenticated
  using (
    owner_id in (select id from public.owner_profiles where user_id = auth.uid())
    or manager_id in (
      select id from public.manager_profiles
      where user_id = auth.uid() or lower(email) = public.caller_email()
    )
  );

drop policy if exists "Managers decide unmask requests" on public.unmask_requests;
create policy "Managers decide unmask requests"
  on public.unmask_requests
  for update
  to authenticated
  using (
    manager_id in (
      select id from public.manager_profiles
      where user_id = auth.uid() or lower(email) = public.caller_email()
    )
  )
  with check (status in ('approved', 'declined'));

drop policy if exists "Parties read placements" on public.placements;
create policy "Parties read placements"
  on public.placements
  for select
  to authenticated
  using (
    owner_id in (select id from public.owner_profiles where user_id = auth.uid())
    or manager_id in (
      select id from public.manager_profiles
      where user_id = auth.uid() or lower(email) = public.caller_email()
    )
  );

-- Owner-safe projection. Same columns the browse query already selects.
-- Email, phone, and property names are null unless contact is allowed.
-- Drop first: Postgres cannot insert first_role ahead of payg_verified
-- with CREATE OR REPLACE VIEW.
drop view if exists public.owner_manager_directory;
create view public.owner_manager_directory
with (security_invoker = true) as
select
  profile.id,
  case
    when public.owner_may_see_manager_contact(profile.id) then profile.email
    else null
  end as email,
  profile.full_name,
  profile.location,
  profile.visibility,
  profile.seeking_permanent,
  profile.seeking_couple,
  profile.seeking_relief,
  case
    when public.owner_may_see_manager_contact(profile.id) then profile.experience_entries
    else (
      select coalesce(
        jsonb_agg(jsonb_set(entry, '{motel_name}', 'null'::jsonb)),
        '[]'::jsonb
      )
      from jsonb_array_elements(coalesce(profile.experience_entries, '[]'::jsonb)) entry
    )
  end as experience_entries,
  profile.pms_systems,
  profile.updated_at,
  profile.multi_division_passed,
  public.manager_is_first_role(profile.experience_entries) as first_role,
  profile.payg_verified,
  profile.acic_police_verified,
  profile.vevo_verified,
  profile.insurance_bondable,
  (profile.crisis_video_path is not null) as crisis_video_complete,
  public.manager_vetting_status(profile.email) as vetting_status
from public.manager_profiles profile;

revoke all on public.owner_manager_directory from anon, public;
grant select on public.owner_manager_directory to authenticated;

-- ---------------------------------------------------------------------------
-- Private storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('verification-docs', 'verification-docs', false, 10485760),
  ('crisis-videos', 'crisis-videos', false, 104857600)
on conflict (id) do update
set public = false;

drop policy if exists "Users read own verification docs" on storage.objects;
create policy "Users read own verification docs"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own verification docs" on storage.objects;
create policy "Users upload own verification docs"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users read own crisis videos" on storage.objects;
create policy "Users read own crisis videos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'crisis-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own crisis videos" on storage.objects;
create policy "Users upload own crisis videos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'crisis-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
