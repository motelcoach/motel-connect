-- Capability tests, blind attempts, and owner benchmarks.
-- Placeholder questions are prefixed "Placeholder —" so they can be
-- replaced in Admin → Tests & Questions. Expand each test toward 20.
--
-- Managers never receive correct_option_index, correct_count, or raw_score_pct.
-- Run after 019_concierge_role_approval.sql.

create table if not exists public.capability_tests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  short_description text not null default '',
  time_limit_seconds integer not null default 900,
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists public.capability_questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.capability_tests (id) on delete cascade,
  sort_order integer not null default 0,
  question_text text not null,
  options jsonb not null,
  correct_option_index integer not null,
  active boolean not null default true,
  constraint capability_questions_four_options check (
    jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4
  ),
  constraint capability_questions_correct_index check (
    correct_option_index between 0 and 3
  )
);

create index if not exists capability_questions_test_idx
  on public.capability_questions (test_id, sort_order);

create table if not exists public.capability_attempts (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.manager_profiles (id) on delete cascade,
  test_id uuid not null references public.capability_tests (id) on delete cascade,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  duration_seconds integer,
  answers jsonb not null default '{}'::jsonb,
  correct_count integer,
  total_questions integer,
  raw_score_pct numeric(5,2),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  unique (manager_id, test_id)
);

create index if not exists capability_attempts_test_completed_idx
  on public.capability_attempts (test_id)
  where status = 'completed';

alter table public.capability_tests enable row level security;
alter table public.capability_questions enable row level security;
alter table public.capability_attempts enable row level security;

-- Questions stay server-only. No select policy, so the browser client
-- cannot read correct_option_index through the data API.
drop policy if exists "Managers read active capability tests" on public.capability_tests;
create policy "Managers read active capability tests"
  on public.capability_tests
  for select
  to authenticated
  using (
    active = true
    and exists (
      select 1
      from public.signups
      where lower(email) = public.caller_email()
        and role = 'manager'
    )
  );

-- Attempts: managers may read only the status columns on their own row.
revoke all on table public.capability_attempts from anon, authenticated;
grant select (manager_id, test_id, started_at, submitted_at, status)
  on table public.capability_attempts to authenticated;

drop policy if exists "Managers read own attempt status" on public.capability_attempts;
create policy "Managers read own attempt status"
  on public.capability_attempts
  for select
  to authenticated
  using (
    manager_id in (
      select id from public.manager_profiles where user_id = auth.uid()
    )
    or manager_id in (
      select id
      from public.manager_profiles
      where lower(email) = public.caller_email()
    )
  );

insert into public.capability_tests (
  id, slug, title, short_description, time_limit_seconds, sort_order
) values
  (
    'a2000001-0000-4000-8000-000000000001',
    'motel-capability',
    'Motel Capability Test',
    'General motel operations and guest problem-solving.',
    900,
    1
  ),
  (
    'a2000001-0000-4000-8000-000000000002',
    'motel-administration',
    'Motel Administration Capability Test',
    'Front-office admin, trust and till balancing, and reservations.',
    720,
    2
  ),
  (
    'a2000001-0000-4000-8000-000000000003',
    'pnl-capability',
    'P&L Capability Test',
    'Occupancy, ADR, RevPAR, wage cost, and a motel profit and loss.',
    900,
    3
  ),
  (
    'a2000001-0000-4000-8000-000000000004',
    'housekeeping-capability',
    'Housekeeping Capability Test',
    'Room turnaround, linen par levels, work health and safety, and rostering.',
    600,
    4
  ),
  (
    'a2000001-0000-4000-8000-000000000005',
    'gds-capability',
    'GDS Capability Test',
    'OTA channels, GDS corporate bookings, rate parity, and inventory.',
    720,
    5
  )
on conflict (id) do nothing;

insert into public.capability_questions (
  id, test_id, sort_order, question_text, options, correct_option_index
) values
  (
    'a2000002-0000-4000-8000-000000000001',
    'a2000001-0000-4000-8000-000000000001',
    1,
    'Placeholder — A guest arrives after midnight and the room is still being cleaned. What do you do first?',
    '["Tell them to wait in the car","Offer a seat, explain the delay, and give a realistic time or another room","Charge a late fee and say nothing","Send them away without calling another motel"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000002',
    'a2000001-0000-4000-8000-000000000001',
    2,
    'Placeholder — The till is $40 short at the end of your shift. What is the right first step?',
    '["Take $40 from petty cash and say nothing","Wait until the next manager is on","Recount, check the receipts, and tell the owner the same day","Delete the last cash sale"]'::jsonb,
    2
  ),
  (
    'a2000002-0000-4000-8000-000000000003',
    'a2000001-0000-4000-8000-000000000001',
    3,
    'Placeholder — A couple asks for a late checkout on a full changeover day. Best answer?',
    '["Promise noon for every room","Refuse every late checkout","Leave the room uncleaned for the next guest","Check the next arrival and offer a short extension only if the room can still be turned"]'::jsonb,
    3
  ),
  (
    'a2000002-0000-4000-8000-000000000004',
    'a2000001-0000-4000-8000-000000000001',
    4,
    'Placeholder — An online booking shows two adults, and four people arrive. What do you do?',
    '["Explain the booking, the extra-person rate, and update the reservation before they go to the room","Ignore it if they have already paid online","Charge a penalty with no explanation","Put them in a larger room and do not record it"]'::jsonb,
    0
  ),
  (
    'a2000002-0000-4000-8000-000000000005',
    'a2000001-0000-4000-8000-000000000001',
    5,
    'Placeholder — The pool gate is open and a child is unsupervised. First action?',
    '["Put a note in the office for the morning","Make the area safe and find the adult travelling with the child","Close the pool for the season","Ask another guest to watch the child"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000006',
    'a2000001-0000-4000-8000-000000000002',
    1,
    'Placeholder — A company pays the room and the guest pays breakfast. How should the account be set up?',
    '["Put every charge on the company","Split the folio so the company gets the room and the guest gets the extras","Put every charge on the guest","Delete breakfast so the company invoice looks smaller"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000007',
    'a2000001-0000-4000-8000-000000000002',
    2,
    'Placeholder — A walk-in wants a room and one clean room is left. What do you record?',
    '["Cash in the drawer and a sticky note","Only their first name","Name, an agreed rate, a payment or bond, and a reservation the next shift can see","Nothing until they check out"]'::jsonb,
    2
  ),
  (
    'a2000002-0000-4000-8000-000000000008',
    'a2000001-0000-4000-8000-000000000002',
    3,
    'Placeholder — Night audit will not balance. What do you do before you close the day?',
    '["Force the day closed and leave a note","Delete payments until it matches","Wait a week for the bookkeeper","Find the out-of-balance charge, correct it, and run the audit again"]'::jsonb,
    3
  ),
  (
    'a2000002-0000-4000-8000-000000000009',
    'a2000001-0000-4000-8000-000000000002',
    4,
    'Placeholder — A guest says they were charged twice for the same night. First check?',
    '["Open the reservation and the folio and compare the posted dates","Refund immediately in cash","Tell them to ring their bank","Cancel the whole stay"]'::jsonb,
    0
  ),
  (
    'a2000002-0000-4000-8000-000000000010',
    'a2000001-0000-4000-8000-000000000002',
    5,
    'Placeholder — A room must come offline for a leaking air conditioner. What must happen in the system?',
    '["Leave it sellable and hope nobody books it","Mark it out of order for those nights, and check the channels have stopped selling it","Only tell housekeeping","Drop the rate to $1"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000011',
    'a2000001-0000-4000-8000-000000000003',
    1,
    'Placeholder — Occupancy is rooms sold divided by rooms available. A 20-room motel sells 15 rooms. Occupancy is?',
    '["15%","50%","75%","100%"]'::jsonb,
    2
  ),
  (
    'a2000002-0000-4000-8000-000000000012',
    'a2000001-0000-4000-8000-000000000003',
    2,
    'Placeholder — ADR is room revenue divided by rooms sold. $3,000 from 15 rooms. ADR is?',
    '["$150","$3,000","$20","$200"]'::jsonb,
    3
  ),
  (
    'a2000002-0000-4000-8000-000000000013',
    'a2000001-0000-4000-8000-000000000003',
    3,
    'Placeholder — RevPAR is room revenue divided by rooms available. $3,000 and 20 rooms available. RevPAR is?',
    '["$150","$200","$75","$3,000"]'::jsonb,
    0
  ),
  (
    'a2000002-0000-4000-8000-000000000014',
    'a2000001-0000-4000-8000-000000000003',
    4,
    'Placeholder — Wage cost is wages divided by the revenue you are measuring. $800 wages on $3,200 room revenue. Wage cost is?',
    '["8%","25%","40%","80%"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000015',
    'a2000001-0000-4000-8000-000000000003',
    5,
    'Placeholder — A quiet Tuesday has low occupancy and a full wage roster. The practical reading is?',
    '["ADR always falls when wages rise","RevPAR ignores empty rooms","Wage cost will look high because revenue is down, so the roster needs a second look","Occupancy is the same as profit"]'::jsonb,
    2
  ),
  (
    'a2000002-0000-4000-8000-000000000016',
    'a2000001-0000-4000-8000-000000000004',
    1,
    'Placeholder — A departure is at 10am and the next arrival is at 2pm. What is the standard?',
    '["Clean it after the new guest is in","Only change the towels","Leave the linen if it looks tidy","The room is stripped, cleaned, checked, and released before the arrival"]'::jsonb,
    3
  ),
  (
    'a2000002-0000-4000-8000-000000000017',
    'a2000001-0000-4000-8000-000000000004',
    2,
    'Placeholder — Linen par level means?',
    '["Enough linen for the rooms in use, plus a spare set in the laundry cycle","One sheet per room for the year","Guests bring their own linen","Buy linen only when you run out mid-stay"]'::jsonb,
    0
  ),
  (
    'a2000002-0000-4000-8000-000000000018',
    'a2000001-0000-4000-8000-000000000004',
    3,
    'Placeholder — A housekeeper reports a loose bathroom tile and a wet floor. First response?',
    '["Tell them to mop and keep going","Make the room safe, leave that bathroom, and record the repair","Ignore it until the owner visits","Put the room straight back online"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000019',
    'a2000001-0000-4000-8000-000000000004',
    4,
    'Placeholder — How do you roster a small team on a full changeover?',
    '["Give every room to one person","Start whoever arrives first, with no list","Match departures to the people and hours you have, and say which rooms are due first","Clean stayovers before every departure"]'::jsonb,
    2
  ),
  (
    'a2000002-0000-4000-8000-000000000020',
    'a2000001-0000-4000-8000-000000000004',
    5,
    'Placeholder — Chemicals under the sink are unlabelled. What should happen?',
    '["Pour them into a drink bottle to save space","Leave them if the team already knows the colour","Put them in a guest room","Take them out of use until they are labelled and stored as the safety sheet says"]'::jsonb,
    3
  ),
  (
    'a2000002-0000-4000-8000-000000000021',
    'a2000001-0000-4000-8000-000000000005',
    1,
    'Placeholder — An OTA rate should match the motel website for the same room and dates. That is called?',
    '["A free upgrade","Rate parity","Overbooking","A walk-in"]'::jsonb,
    1
  ),
  (
    'a2000002-0000-4000-8000-000000000022',
    'a2000001-0000-4000-8000-000000000005',
    2,
    'Placeholder — A corporate guest books through a GDS. What do you need on the reservation?',
    '["Only a photo of a credit card","Nothing until checkout","The company name, the agreed rate, and the guest name before arrival","A cash bond taken on an OTA"]'::jsonb,
    2
  ),
  (
    'a2000002-0000-4000-8000-000000000023',
    'a2000001-0000-4000-8000-000000000005',
    3,
    'Placeholder — Two rooms are closed for maintenance, but an OTA still sells them. What went wrong?',
    '["The guest used the wrong name","Parity means rooms can be oversold","GDS bookings ignore availability","Inventory was not updated on the channel"]'::jsonb,
    3
  ),
  (
    'a2000002-0000-4000-8000-000000000024',
    'a2000001-0000-4000-8000-000000000005',
    4,
    'Placeholder — A channel manager''s job in a motel is to?',
    '["Push rates and availability so the motel is not double sold","Replace the night audit","Set the housekeeping roster","File the BAS"]'::jsonb,
    0
  ),
  (
    'a2000002-0000-4000-8000-000000000025',
    'a2000001-0000-4000-8000-000000000005',
    5,
    'Placeholder — An OTA promotion undercuts the front-desk rate. What do you check first?',
    '["Turn off every channel for the month","The rate plan on that channel, and whether the same deal belongs on your own site","Raise the walk-in rate above the OTA","Refund every past booking"]'::jsonb,
    1
  )
on conflict (id) do nothing;

create or replace function public.owner_capability_benchmarks(target_manager_id uuid)
returns table (
  test_id uuid,
  slug text,
  title text,
  display_mode text,
  relative_index integer,
  label text,
  taken boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') is distinct from 'service_role'
    and coalesce(auth.role(), '') is distinct from 'service_role' then
    if not public.caller_is_owner() or public.owner_blocked_from_manager(target_manager_id) then
      return;
    end if;
  end if;

  return query
  with cohort as (
    select
      attempt.test_id,
      count(*)::integer as cohort_count,
      count(*) filter (where attempt.raw_score_pct >= 90)::integer as high_count
    from public.capability_attempts attempt
    where attempt.status = 'completed'
      and attempt.raw_score_pct is not null
    group by attempt.test_id
  ),
  ranked as (
    select
      attempt.manager_id,
      attempt.test_id,
      attempt.raw_score_pct,
      round(
        (
          cume_dist() over (
            partition by attempt.test_id
            order by attempt.raw_score_pct asc
          ) * 100
        )
      )::integer as relative_index
    from public.capability_attempts attempt
    where attempt.status = 'completed'
      and attempt.raw_score_pct is not null
  )
  select
    tests.id as test_id,
    tests.slug,
    tests.title,
    case
      when ranked.manager_id is null then 'not_taken'
      when coalesce(cohort.cohort_count, 0) >= 3
        and cohort.high_count::numeric / cohort.cohort_count >= 0.85
        then 'knowledgeable'
      when coalesce(cohort.cohort_count, 0) < 3 and ranked.raw_score_pct >= 85
        then 'knowledgeable'
      when coalesce(cohort.cohort_count, 0) < 3 then 'benchmarking'
      else 'index'
    end as display_mode,
    case
      when ranked.manager_id is null then null
      when coalesce(cohort.cohort_count, 0) >= 3
        and cohort.high_count::numeric / cohort.cohort_count >= 0.85
        then null
      when coalesce(cohort.cohort_count, 0) < 3 then null
      else ranked.relative_index
    end as relative_index,
    case
      when ranked.manager_id is null then 'Not taken yet'
      when coalesce(cohort.cohort_count, 0) >= 3
        and cohort.high_count::numeric / cohort.cohort_count >= 0.85
        then 'Knowledgeable'
      when coalesce(cohort.cohort_count, 0) < 3 and ranked.raw_score_pct >= 85
        then 'Knowledgeable'
      when coalesce(cohort.cohort_count, 0) < 3 then 'Completed'
      else 'Index'
    end as label,
    ranked.manager_id is not null as taken
  from public.capability_tests tests
  left join ranked
    on ranked.test_id = tests.id
   and ranked.manager_id = target_manager_id
  left join cohort on cohort.test_id = tests.id
  where tests.active
  order by tests.sort_order;
end;
$$;

revoke all on function public.owner_capability_benchmarks(uuid) from public, anon;
grant execute on function public.owner_capability_benchmarks(uuid) to authenticated, service_role;

-- Verified: finished profile, one confirmed reference, and either a passed
-- booking software check already on file or a completed Motel Capability test.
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
    and (
      exists (
        select 1
        from public.manager_pms_tests test
        where lower(test.manager_email) = lower(manager_vetting_status.manager_email)
          and test.status = 'passed'
      )
      or exists (
        select 1
        from public.capability_attempts attempt
        join public.capability_tests test on test.id = attempt.test_id
        join public.manager_profiles profile on profile.id = attempt.manager_id
        where lower(profile.email) = lower(manager_vetting_status.manager_email)
          and test.slug = 'motel-capability'
          and attempt.status = 'completed'
      )
    )
    then 'vetted'
    else 'unvetted'
  end;
$$;
