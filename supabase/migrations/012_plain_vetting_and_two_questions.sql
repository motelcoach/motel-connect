-- Verified is a finished profile, one confirmed reference, and a passed
-- booking software check. Police, ID, and payslip stay optional.
-- Each interview track keeps two active questions: a short background
-- intro, then one guest or property problem. The third seed is switched off.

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

update public.interview_questions
set
  category_label = 'Your background',
  question_text = 'Introduce yourself and talk through your experience as a motel manager and what do you think is the most important trait as a motel manager.',
  prep_seconds = 15,
  max_answer_seconds = 180,
  active = true
where id = 'c1d0a001-0000-4000-8000-000000000001';

update public.interview_questions
set
  category_label = 'A guest problem',
  question_text = 'A guest is at the desk after midnight. The room they booked is not ready, and they are upset. What do you say, and what do you do in the next few minutes?',
  prep_seconds = 20,
  max_answer_seconds = 90,
  active = true
where id = 'c1d0a001-0000-4000-8000-000000000002';

update public.interview_questions
set active = false
where id = 'c1d0a001-0000-4000-8000-000000000003';

update public.interview_questions
set
  category_label = 'Your background',
  question_text = 'Introduce yourself and talk through your experience as a motel manager and what do you think is the most important trait as a motel manager.',
  prep_seconds = 15,
  max_answer_seconds = 180,
  active = true
where id = 'c1d0a002-0000-4000-8000-000000000001';

update public.interview_questions
set
  category_label = 'A guest problem',
  question_text = 'A guest says their room key will not work and they have luggage in the rain. The manager is not on site. What do you do first?',
  prep_seconds = 20,
  max_answer_seconds = 90,
  active = true
where id = 'c1d0a002-0000-4000-8000-000000000002';

update public.interview_questions
set active = false
where id = 'c1d0a002-0000-4000-8000-000000000003';
