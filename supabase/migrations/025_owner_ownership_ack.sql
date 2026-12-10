-- Records the owner's acknowledgement that they represent the motel.
-- Run after 024.

alter table public.owner_profiles
  add column if not exists ownership_acknowledged boolean not null default false;
