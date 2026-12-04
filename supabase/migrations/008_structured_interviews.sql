-- Structured, track-aware video interview questions.
-- Run in the Supabase SQL editor after 007.
-- The 2:00 AM crisis video stays on manager_profiles.crisis_video_path.
-- Interview answers live in manager_interview_responses and the private
-- interview-videos bucket. Owners do not get a table select policy for
-- playback; owner_manager_directory only exposes counts.

-- ---------------------------------------------------------------------------
-- Question bank
-- ---------------------------------------------------------------------------

create table if not exists public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  track text not null check (track in ('experienced', 'first_role')),
  sort_order integer not null,
  category_label text not null,
  question_text text not null,
  prep_seconds integer not null default 30,
  max_answer_seconds integer not null default 90,
  allow_retake boolean not null default true,
  active boolean not null default true,
  unique (track, sort_order)
);

alter table public.interview_questions enable row level security;

drop policy if exists "Authenticated read active interview questions" on public.interview_questions;
create policy "Authenticated read active interview questions"
  on public.interview_questions
  for select
  to authenticated
  using (active);

insert into public.interview_questions (
  id,
  track,
  sort_order,
  category_label,
  question_text,
  prep_seconds,
  max_answer_seconds,
  allow_retake,
  active
) values
  (
    'c1d0a001-0000-4000-8000-000000000001',
    'experienced',
    1,
    'Daily handover',
    'Walk us through a daily handover you have run across housekeeping, maintenance, and front desk. What did you check, who did you brief, and what did you do when something was still open from the night before?',
    30,
    90,
    true,
    true
  ),
  (
    'c1d0a001-0000-4000-8000-000000000002',
    'experienced',
    2,
    'Rates, walk-ins and takings',
    'A Friday night is busy with OTA bookings, walk-ins at the desk, and the EFTPOS settlement still to reconcile. How do you keep rate parity, take the walk-in properly, and balance cash and EFTPOS before you hand over?',
    30,
    90,
    true,
    true
  ),
  (
    'c1d0a001-0000-4000-8000-000000000003',
    'experienced',
    3,
    'Live-in stamina and boundaries',
    'This role is onsite and live-in. Tell us how you keep your stamina across a long week, and how you hold a clear boundary when a guest wants you available after hours.',
    30,
    90,
    true,
    true
  ),
  (
    'c1d0a002-0000-4000-8000-000000000001',
    'first_role',
    1,
    'Busiest shift',
    'Describe the busiest shift or handover you have handled under pressure. What was going wrong, what did you take responsibility for, and how did the next person know what was still outstanding?',
    30,
    90,
    true,
    true
  ),
  (
    'c1d0a002-0000-4000-8000-000000000002',
    'first_role',
    2,
    'Tills and bookings',
    'Tell us about a time you balanced a till, settled EFTPOS, or changed a booking and the numbers had to be right. What did you check before you closed the shift?',
    30,
    90,
    true,
    true
  ),
  (
    'c1d0a002-0000-4000-8000-000000000003',
    'first_role',
    3,
    'Ready for onsite management',
    'Why are you ready to step into onsite motel management? Give an example of a problem you solved without a manager standing next to you.',
    30,
    90,
    true,
    true
  )
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Responses. One row per manager and question. The first save is the original
-- take. One later video replacement is the retake, then the row is locked.
-- ---------------------------------------------------------------------------

create table if not exists public.manager_interview_responses (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.manager_profiles (id) on delete cascade,
  question_id uuid not null references public.interview_questions (id) on delete cascade,
  question_snapshot text not null,
  video_path text not null,
  duration_seconds integer,
  retake_used boolean not null default false,
  recorded_at timestamptz not null default now(),
  unique (manager_id, question_id)
);

create index if not exists manager_interview_responses_manager_idx
  on public.manager_interview_responses (manager_id);

create or replace function public.manager_interview_responses_guard()
returns trigger
language plpgsql
as $$
declare
  question_allows_retake boolean;
begin
  if tg_op = 'UPDATE' then
    if old.retake_used then
      raise exception 'This interview answer can no longer be replaced.';
    end if;

    if new.manager_id is distinct from old.manager_id
      or new.question_id is distinct from old.question_id
      or new.question_snapshot is distinct from old.question_snapshot
    then
      raise exception 'The interview question on this answer cannot be changed.';
    end if;

    if new.video_path is distinct from old.video_path then
      select allow_retake
      into question_allows_retake
      from public.interview_questions
      where id = old.question_id;

      if coalesce(question_allows_retake, false) = false then
        raise exception 'This interview question does not allow a retake.';
      end if;

      new.retake_used := true;
      new.recorded_at := now();
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists manager_interview_responses_guard on public.manager_interview_responses;
create trigger manager_interview_responses_guard
  before update on public.manager_interview_responses
  for each row
  execute function public.manager_interview_responses_guard();

alter table public.manager_interview_responses enable row level security;

drop policy if exists "Managers read own interview responses" on public.manager_interview_responses;
create policy "Managers read own interview responses"
  on public.manager_interview_responses
  for select
  to authenticated
  using (
    manager_id in (
      select id
      from public.manager_profiles
      where user_id = auth.uid()
        or lower(email) = public.caller_email()
    )
  );

drop policy if exists "Managers insert own interview responses" on public.manager_interview_responses;
create policy "Managers insert own interview responses"
  on public.manager_interview_responses
  for insert
  to authenticated
  with check (
    retake_used = false
    and manager_id in (
      select id
      from public.manager_profiles
      where user_id = auth.uid()
        or lower(email) = public.caller_email()
    )
  );

drop policy if exists "Managers replace own interview response once" on public.manager_interview_responses;
create policy "Managers replace own interview response once"
  on public.manager_interview_responses
  for update
  to authenticated
  using (
    retake_used = false
    and manager_id in (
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

-- Counts only. No video path. Security definer so the owner directory can
-- show progress without giving owners select access to the response rows.
create or replace function public.manager_interview_summary(manager_profile_id uuid)
returns table (
  response_count integer,
  completed boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    (
      select count(*)::integer
      from public.manager_interview_responses response
      where response.manager_id = profile.id
    ) + case
      when profile.crisis_video_path is not null then 1
      else 0
    end as response_count,
    (
      profile.crisis_video_path is not null
      and exists (
        select 1
        from public.interview_questions question
        where question.active
          and question.track = case
            when public.manager_is_first_role(profile.experience_entries) then 'first_role'
            else 'experienced'
          end
      )
      and not exists (
        select 1
        from public.interview_questions question
        where question.active
          and question.track = case
            when public.manager_is_first_role(profile.experience_entries) then 'first_role'
            else 'experienced'
          end
          and not exists (
            select 1
            from public.manager_interview_responses response
            where response.manager_id = profile.id
              and response.question_id = question.id
          )
      )
    ) as completed
  from public.manager_profiles profile
  where profile.id = manager_profile_id;
$$;

revoke all on function public.manager_interview_summary(uuid) from public, anon;
grant execute on function public.manager_interview_summary(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Owner directory. Existing 007 columns stay in the same order.
-- New columns are appended.
-- ---------------------------------------------------------------------------

drop view if exists public.owner_manager_directory cascade;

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
  public.manager_vetting_status(profile.email) as vetting_status,
  coalesce(summary.response_count, 0) as interview_response_count,
  coalesce(summary.completed, false) as interview_completed
from public.manager_profiles profile
left join lateral public.manager_interview_summary(profile.id) summary on true;

revoke all on public.owner_manager_directory from anon, public;
grant select on public.owner_manager_directory to authenticated;

-- ---------------------------------------------------------------------------
-- Private interview videos. Crisis videos stay in crisis-videos.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('interview-videos', 'interview-videos', false, 104857600)
on conflict (id) do update
set public = false;

drop policy if exists "Users read own interview videos" on storage.objects;
create policy "Users read own interview videos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'interview-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own interview videos" on storage.objects;
create policy "Users upload own interview videos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'interview-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
