-- Profile photo and GuestPoint badge.
-- Run in the Supabase SQL editor after 013.

alter table public.manager_profiles
  add column if not exists avatar_path text,
  add column if not exists guestpoint_badge boolean not null default false;

insert into storage.buckets (id, name, public, file_size_limit)
values ('profile-photos', 'profile-photos', false, 5242880)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880;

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

drop policy if exists "Users delete own profile photos" on storage.objects;
create policy "Users delete own profile photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
