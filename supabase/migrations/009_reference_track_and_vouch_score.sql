-- Reference track, generic-email domains, and vouch score.
-- Run after 007. Safe to re-run.

alter table public.manager_references
  add column if not exists reference_track text;

alter table public.manager_references
  drop constraint if exists manager_references_reference_track_check;

alter table public.manager_references
  add constraint manager_references_reference_track_check
  check (
    reference_track is null
    or reference_track in ('first_role_stepping_up', 'experienced_owner')
  );

create or replace function public.manager_references_guard()
returns trigger
language plpgsql
as $$
begin
  new.is_generic_email := coalesce(new.owner_email, '') ~* '@(gmail\.com|googlemail\.com|yahoo\.com|yahoo\.com\.au|hotmail\.com|outlook\.com|live\.com|icloud\.com|me\.com|msn\.com|bigpond\.com|bigpond\.net\.au|optusnet\.com\.au)$';

  if new.status = 'confirmed' and new.confirmed_at is null then
    new.confirmed_at := now();
  end if;

  return new;
end;
$$;

-- Weighted average of confirmed 1–5 ratings. Weight is 1.0 until the owner is KYB verified.
create or replace function public.refresh_vouch_score(target_email text)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  next_score numeric;
begin
  select coalesce(
    sum(reference.weight_multiplier * reference.q_financial_rating)
      / nullif(sum(reference.weight_multiplier), 0),
    0
  )
  into next_score
  from public.manager_references reference
  where lower(reference.manager_email) = lower(target_email)
    and reference.status = 'confirmed'
    and reference.q_financial_rating is not null;

  update public.manager_profiles
  set vouch_score = round(coalesce(next_score, 0), 2),
      updated_at = now()
  where lower(email) = lower(target_email);

  return round(coalesce(next_score, 0), 2);
end;
$$;

create or replace function public.manager_references_score_refresh()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_vouch_score(coalesce(new.manager_email, old.manager_email));
  return null;
end;
$$;

drop trigger if exists manager_references_score_refresh on public.manager_references;
create trigger manager_references_score_refresh
  after insert or update of status, q_financial_rating, weight_multiplier
  on public.manager_references
  for each row
  execute function public.manager_references_score_refresh();

create or replace function public.owner_kyb_reference_weight()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kyb_status = 'verified'
    and (tg_op = 'INSERT' or old.kyb_status is distinct from 'verified')
  then
    update public.manager_references
    set weight_multiplier = 2.5,
        updated_at = now()
    where claimed_owner_id = new.id
      and weight_multiplier is distinct from 2.5;
  end if;

  return new;
end;
$$;

drop trigger if exists owner_kyb_reference_weight on public.owner_profiles;
create trigger owner_kyb_reference_weight
  after insert or update of kyb_status
  on public.owner_profiles
  for each row
  execute function public.owner_kyb_reference_weight();
