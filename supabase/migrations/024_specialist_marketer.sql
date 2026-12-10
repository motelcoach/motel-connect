-- Adds Marketer to specialist practices.
-- Run after 023. Safe to run again.

alter table public.specialist_profiles
  drop constraint if exists specialist_profiles_practice_check;

alter table public.specialist_profiles
  add constraint specialist_profiles_practice_check
  check (
    practice in (
      'accounts',
      'marketer',
      'motel_broker',
      'finance_broker',
      'revenue_manager',
      'coach',
      'pms_provider',
      'channel_manager'
    )
  );
