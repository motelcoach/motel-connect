-- Real-world matching: guest-room residence, stealth listings, dates,
-- state reach, and salary scope. Run after 016.

alter table public.owner_profiles drop constraint if exists owner_profiles_accommodation_type_check;
alter table public.owner_profiles
  add constraint owner_profiles_accommodation_type_check
  check (accommodation_type in ('none', 'motel_guest_room', '1_bed', '2_bed', '3_bed'));

alter table public.owner_openings drop constraint if exists owner_openings_accommodation_type_check;
alter table public.owner_openings
  add constraint owner_openings_accommodation_type_check
  check (
    accommodation_type is null
    or accommodation_type in ('none', 'motel_guest_room', '1_bed', '2_bed', '3_bed')
  );

alter table public.owner_openings
  add column if not exists hide_motel_name boolean not null default false,
  add column if not exists state text,
  add column if not exists start_date date,
  add column if not exists end_date date,
  add column if not exists dates_flexible boolean not null default false,
  add column if not exists willing_to_train_pms boolean not null default true,
  add column if not exists salary_scope text not null default 'combined_couple';

alter table public.owner_openings drop constraint if exists owner_openings_salary_scope_check;
alter table public.owner_openings
  add constraint owner_openings_salary_scope_check
  check (salary_scope in ('single', 'combined_couple'));

alter table public.manager_profiles
  add column if not exists open_australia_wide boolean not null default false,
  add column if not exists preferred_states text[] not null default '{}';

-- Keep the 016 column order. New reach fields are appended.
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
  coalesce(summary.completed, false) as interview_completed,
  profile.abn_work_ready,
  profile.min_bedrooms_needed,
  profile.channel_managers_known,
  profile.comfortable_hands_on_cleaning,
  profile.comfortable_cooking_fb,
  profile.open_australia_wide,
  profile.preferred_states
from public.manager_profiles profile
left join lateral public.manager_interview_summary(profile.id) summary on true;

revoke all on public.owner_manager_directory from anon, public;
grant select on public.owner_manager_directory to authenticated;
