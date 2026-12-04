-- Property defaults, role snapshots, and manager practical preferences.
-- 015 is already the ABN and interest migration. Run this after 015.

alter table public.owner_profiles
  add column if not exists accommodation_type text not null default '1_bed',
  add column if not exists primary_pms text,
  add column if not exists channel_manager text,
  add column if not exists reception_hours text,
  add column if not exists cleaning_expectations text not null default 'strip_and_laundry_help',
  add column if not exists maintenance_expectations text not null default 'grounds_pool_basic',
  add column if not exists pets_allowed text not null default 'no',
  add column if not exists restaurant_tasks text not null default 'none';

alter table public.owner_profiles drop constraint if exists owner_profiles_accommodation_type_check;
alter table public.owner_profiles
  add constraint owner_profiles_accommodation_type_check
  check (accommodation_type in ('none', '1_bed', '2_bed', '3_bed'));

alter table public.owner_profiles drop constraint if exists owner_profiles_cleaning_expectations_check;
alter table public.owner_profiles
  add constraint owner_profiles_cleaning_expectations_check
  check (cleaning_expectations in ('supervise_only', 'strip_and_laundry_help', 'hands_on_daily_cleaning'));

alter table public.owner_profiles drop constraint if exists owner_profiles_maintenance_expectations_check;
alter table public.owner_profiles
  add constraint owner_profiles_maintenance_expectations_check
  check (maintenance_expectations in ('trades_only', 'grounds_pool_basic', 'hands_on_repairs'));

alter table public.owner_profiles drop constraint if exists owner_profiles_pets_allowed_check;
alter table public.owner_profiles
  add constraint owner_profiles_pets_allowed_check
  check (pets_allowed in ('yes', 'small_pet_considered', 'no'));

alter table public.owner_profiles drop constraint if exists owner_profiles_restaurant_tasks_check;
alter table public.owner_profiles
  add constraint owner_profiles_restaurant_tasks_check
  check (restaurant_tasks in ('none', 'breakfast_trays_only', 'restaurant_bar_service', 'cooking_required'));

alter table public.owner_openings
  add column if not exists placement_category text not null default 'permanent',
  add column if not exists team_preference text not null default 'no_preference',
  add column if not exists accommodation_type text,
  add column if not exists channel_manager text,
  add column if not exists reception_hours text,
  add column if not exists cleaning_expectations text,
  add column if not exists maintenance_expectations text,
  add column if not exists pets_allowed text,
  add column if not exists restaurant_tasks text,
  add column if not exists pay_structure text not null default 'salary_super_package',
  add column if not exists daily_rate_min integer,
  add column if not exists daily_rate_max integer,
  add column if not exists salary_min integer,
  add column if not exists salary_max integer,
  add column if not exists includes_accom_and_bills boolean not null default true,
  add column if not exists designated_time_off boolean not null default true,
  add column if not exists roster_notes text,
  add column if not exists room_count integer;

alter table public.owner_openings drop constraint if exists owner_openings_placement_category_check;
alter table public.owner_openings
  add constraint owner_openings_placement_category_check
  check (placement_category in ('relief', 'permanent'));

alter table public.owner_openings drop constraint if exists owner_openings_team_preference_check;
alter table public.owner_openings
  add constraint owner_openings_team_preference_check
  check (team_preference in ('individual', 'couple', 'no_preference'));

alter table public.owner_openings drop constraint if exists owner_openings_pay_structure_check;
alter table public.owner_openings
  add constraint owner_openings_pay_structure_check
  check (pay_structure in ('abn_daily', 'salary_super_package'));

alter table public.owner_openings drop constraint if exists owner_openings_accommodation_type_check;
alter table public.owner_openings
  add constraint owner_openings_accommodation_type_check
  check (accommodation_type is null or accommodation_type in ('none', '1_bed', '2_bed', '3_bed'));

alter table public.owner_openings drop constraint if exists owner_openings_cleaning_expectations_check;
alter table public.owner_openings
  add constraint owner_openings_cleaning_expectations_check
  check (
    cleaning_expectations is null
    or cleaning_expectations in ('supervise_only', 'strip_and_laundry_help', 'hands_on_daily_cleaning')
  );

alter table public.owner_openings drop constraint if exists owner_openings_maintenance_expectations_check;
alter table public.owner_openings
  add constraint owner_openings_maintenance_expectations_check
  check (
    maintenance_expectations is null
    or maintenance_expectations in ('trades_only', 'grounds_pool_basic', 'hands_on_repairs')
  );

alter table public.owner_openings drop constraint if exists owner_openings_pets_allowed_check;
alter table public.owner_openings
  add constraint owner_openings_pets_allowed_check
  check (pets_allowed is null or pets_allowed in ('yes', 'small_pet_considered', 'no'));

alter table public.owner_openings drop constraint if exists owner_openings_restaurant_tasks_check;
alter table public.owner_openings
  add constraint owner_openings_restaurant_tasks_check
  check (
    restaurant_tasks is null
    or restaurant_tasks in ('none', 'breakfast_trays_only', 'restaurant_bar_service', 'cooking_required')
  );

update public.owner_openings
set placement_category = 'relief',
    pay_structure = 'abn_daily'
where role_type = 'relief';

update public.owner_openings
set team_preference = 'couple'
where role_type = 'couple';

alter table public.manager_profiles
  add column if not exists abn_work_ready text not null default 'yes_have_abn',
  add column if not exists min_bedrooms_needed integer not null default 1,
  add column if not exists channel_managers_known text[] not null default '{}',
  add column if not exists comfortable_hands_on_cleaning boolean not null default true,
  add column if not exists comfortable_cooking_fb boolean not null default false;

alter table public.manager_profiles drop constraint if exists manager_profiles_abn_work_ready_check;
alter table public.manager_profiles
  add constraint manager_profiles_abn_work_ready_check
  check (abn_work_ready in ('yes_have_abn', 'happy_to_get_abn', 'payroll_only'));

alter table public.manager_profiles drop constraint if exists manager_profiles_min_bedrooms_needed_check;
alter table public.manager_profiles
  add constraint manager_profiles_min_bedrooms_needed_check
  check (min_bedrooms_needed in (0, 1, 2, 3));

-- Keep the 008 column order. New practical fields are appended.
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
  profile.comfortable_cooking_fb
from public.manager_profiles profile
left join lateral public.manager_interview_summary(profile.id) summary on true;

revoke all on public.owner_manager_directory from anon, public;
grant select on public.owner_manager_directory to authenticated;
