-- manager_vetting_status compared reference and PMS rows to their own
-- manager_email column, so any confirmed vouch and any passed test
-- made every complete GM profile look vetted.
-- Qualify the function argument. Argument name stays manager_email.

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
