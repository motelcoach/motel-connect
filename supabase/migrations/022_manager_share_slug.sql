-- Short public share links for manager profiles, plus the private
-- profile-photos bucket if 014 has not been run yet.

alter table public.manager_profiles
  add column if not exists avatar_path text,
  add column if not exists share_slug text;

create unique index if not exists manager_profiles_share_slug_key
  on public.manager_profiles (share_slug);

create or replace function public.manager_share_slug(full_name text, profile_id uuid)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  base text;
  candidate text;
  attempt int := 0;
begin
  base := lower(
    regexp_replace(
      split_part(coalesce(nullif(btrim(full_name), ''), 'manager'), ' ', 1),
      '[^a-z0-9]+',
      '',
      'g'
    )
  );
  if base is null or base = '' then
    base := 'manager';
  end if;
  base := left(base, 24);
  candidate := base || '-' || left(replace(profile_id::text, '-', ''), 4);

  while exists (
    select 1
    from public.manager_profiles profile
    where profile.share_slug = candidate
      and profile.id is distinct from profile_id
  ) loop
    attempt := attempt + 1;
    candidate := base || '-' || left(replace(profile_id::text, '-', ''), 4) || attempt::text;
    exit when attempt > 20;
  end loop;

  return candidate;
end;
$$;

create or replace function public.assign_manager_share_slug()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.share_slug is null or btrim(new.share_slug) = '' then
    if new.id is null then
      new.id := gen_random_uuid();
    end if;
    new.share_slug := public.manager_share_slug(new.full_name, new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists manager_profiles_share_slug on public.manager_profiles;
create trigger manager_profiles_share_slug
  before insert on public.manager_profiles
  for each row
  execute function public.assign_manager_share_slug();

do $$
declare
  profile_row record;
begin
  for profile_row in
    select id, full_name
    from public.manager_profiles
    where share_slug is null
  loop
    update public.manager_profiles
    set share_slug = public.manager_share_slug(profile_row.full_name, profile_row.id)
    where id = profile_row.id
      and share_slug is null;
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit)
values ('profile-photos', 'profile-photos', false, 5242880)
on conflict (id) do nothing;

drop policy if exists "Users read own profile photos" on storage.objects;
create policy "Users read own profile photos"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload own profile photos" on storage.objects;
create policy "Users upload own profile photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own profile photos" on storage.objects;
create policy "Users update own profile photos"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete own profile photos" on storage.objects;
create policy "Users delete own profile photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
