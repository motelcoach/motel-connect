"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { authRedirectOrigin } from "@/lib/auth/magic-link";
import { requireSession } from "@/lib/auth/session";
import { digitsOnly, isValidAbn } from "@/lib/abr";
import { isFirstManagerRole } from "@/lib/first-role";
import {
  bookingSoftwareFits,
  isAuState,
  isOpeningRole,
  openingRoleLabel,
  regionFit,
  type OpeningRole,
} from "@/lib/opening-match";
import {
  COMPUTER_SKILLS,
  DEFAULT_PROPERTY,
  MARKETING_SKILLS,
  isAbnReady,
  isAccommodationType,
  isCleaning,
  isMaintenance,
  isPay,
  isPets,
  isPlacement,
  isRestaurant,
  isSalaryScope,
  isTeam,
  missingListedSkills,
  openingFitsManager,
  publicMotelLabel,
  roleSummaryLines,
  type AbnWorkReady,
  type AccommodationType,
  type CleaningExpectation,
  type MaintenanceExpectation,
  type ManagerFit,
  type OpeningFit,
  type PayStructure,
  type PetsAllowed,
  type PlacementCategory,
  type PropertyDefaults,
  type RestaurantTasks,
  type SalaryScope,
  type TeamPreference,
} from "@/lib/recruitment";
import { sendInterestEmail, sendOpeningEmailBatch } from "@/lib/resend";
import { PROFILE_ID_RE } from "@/lib/owner-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  ActionResult,
  ManagerExperienceEntry,
  ManagerOpening,
  OwnerOpening,
} from "@/lib/types";

const OPENING_COLUMNS_SPEC =
  "id, owner_id, motel_name, role_type, location, booking_system, summary, live_in, open_to_first_role, status, created_at, placement_category, team_preference, accommodation_type, channel_manager, reception_hours, cleaning_expectations, maintenance_expectations, pets_allowed, restaurant_tasks, pay_structure, daily_rate_min, daily_rate_max, salary_min, salary_max, includes_accom_and_bills, designated_time_off, roster_notes, room_count";

const OPENING_COLUMNS_WORLD = `${OPENING_COLUMNS_SPEC}, hide_motel_name, state, start_date, end_date, dates_flexible, willing_to_train_pms, salary_scope`;

const OPENING_COLUMNS = `${OPENING_COLUMNS_WORLD}, computer_required, marketing_required, approval_status, approval_token, client_email, client_name, created_by_admin`;

const OPENING_COLUMNS_LEGACY =
  "id, owner_id, motel_name, role_type, location, booking_system, summary, live_in, status, created_at";

type OpeningRow = {
  id: string;
  owner_id: string;
  motel_name: string;
  role_type: string;
  location: string;
  booking_system: string | null;
  summary: string;
  live_in: boolean;
  open_to_first_role?: boolean | null;
  status: string;
  created_at: string;
  placement_category?: string | null;
  team_preference?: string | null;
  accommodation_type?: string | null;
  channel_manager?: string | null;
  reception_hours?: string | null;
  cleaning_expectations?: string | null;
  maintenance_expectations?: string | null;
  pets_allowed?: string | null;
  restaurant_tasks?: string | null;
  pay_structure?: string | null;
  daily_rate_min?: number | null;
  daily_rate_max?: number | null;
  salary_min?: number | null;
  salary_max?: number | null;
  includes_accom_and_bills?: boolean | null;
  designated_time_off?: boolean | null;
  roster_notes?: string | null;
  room_count?: number | null;
  hide_motel_name?: boolean | null;
  state?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  dates_flexible?: boolean | null;
  willing_to_train_pms?: boolean | null;
  salary_scope?: string | null;
  computer_required?: string[] | null;
  marketing_required?: string[] | null;
  approval_status?: string | null;
  approval_token?: string | null;
  client_email?: string | null;
  client_name?: string | null;
  created_by_admin?: boolean | null;
};

type OwnerRow = {
  id: string;
  abn: string | null;
  motel_name: string;
  suburb: string | null;
  full_name: string;
  email: string;
  kyb_status: string;
  room_count?: number | null;
  accommodation_type?: string | null;
  primary_pms?: string | null;
  channel_manager?: string | null;
  reception_hours?: string | null;
  cleaning_expectations?: string | null;
  maintenance_expectations?: string | null;
  pets_allowed?: string | null;
  restaurant_tasks?: string | null;
  state?: string | null;
};

function missingTable(message: string) {
  return /owner_openings|schema cache|opening_emails/i.test(message);
}

function asRole(value: string): OpeningRole {
  return isOpeningRole(value) ? value : "permanent";
}

function toOwnerOpening(row: OpeningRow, emailedCount: number): OwnerOpening {
  return {
    id: row.id,
    motelName: row.motel_name,
    roleType: asRole(row.role_type),
    location: row.location,
    bookingSystem: row.booking_system,
    summary: row.summary,
    liveIn: row.live_in,
    openToFirstRole: row.open_to_first_role !== false,
    hideMotelName: row.hide_motel_name === true,
    status: row.status === "closed" ? "closed" : "open",
    emailedCount,
    createdAt: row.created_at,
  };
}

function optionalEnum<T extends string>(
  value: string | null | undefined,
  guard: (value: string) => value is T,
) {
  const text = value?.trim() ?? "";
  return text && guard(text) ? text : null;
}

function openingFitFromRow(row: OpeningRow): OpeningFit {
  const placement = optionalEnum(row.placement_category, isPlacement);
  const team = optionalEnum(row.team_preference, isTeam);
  return {
    placementCategory:
      placement ?? (row.role_type === "relief" ? "relief" : "permanent"),
    teamPreference:
      team ?? (row.role_type === "couple" ? "couple" : "no_preference"),
    petsAllowed: optionalEnum(row.pets_allowed, isPets),
    accommodationType: optionalEnum(row.accommodation_type, isAccommodationType),
    payStructure:
      optionalEnum(row.pay_structure, isPay) ??
      (row.role_type === "relief" ? "abn_daily" : null),
    restaurantTasks: optionalEnum(row.restaurant_tasks, isRestaurant),
    cleaning: optionalEnum(row.cleaning_expectations, isCleaning),
  };
}

function splitImmediate(notes: string | null | undefined, permanent: boolean) {
  const text = notes?.trim() ?? "";
  if (!permanent) return { immediate: false, notes: text };
  if (text === "Immediate start") return { immediate: true, notes: "" };
  if (text.startsWith("Immediate start\n")) {
    return { immediate: true, notes: text.slice("Immediate start\n".length) };
  }
  return { immediate: false, notes: text };
}

function summaryFromRow(row: OpeningRow) {
  const fit = openingFitFromRow(row);
  const shown = publicMotelLabel({
    hideMotelName: row.hide_motel_name === true,
    motelName: row.motel_name,
    roomCount: row.room_count ?? null,
    location: row.location,
    state: row.state,
  });
  const roster = splitImmediate(
    row.roster_notes,
    fit.placementCategory === "permanent",
  );
  const salaryScope = isSalaryScope(row.salary_scope ?? "")
    ? row.salary_scope
    : null;
  const showScope =
    fit.payStructure === "salary_super_package" &&
    (fit.teamPreference === "couple" || fit.teamPreference === "no_preference");
  return roleSummaryLines({
    motelName: shown.title,
    location: shown.place,
    roomCount: row.room_count ?? null,
    accommodationType: fit.accommodationType,
    pets: fit.petsAllowed,
    bookingSystem: row.booking_system,
    channelManager: row.channel_manager ?? null,
    receptionHours: row.reception_hours ?? null,
    cleaning: optionalEnum(row.cleaning_expectations, isCleaning),
    maintenance: optionalEnum(row.maintenance_expectations, isMaintenance),
    restaurant: fit.restaurantTasks,
    rosterNotes: roster.notes,
    payStructure: fit.payStructure,
    dailyMin: row.daily_rate_min ?? null,
    dailyMax: row.daily_rate_max ?? null,
    salaryMin: row.salary_min ?? null,
    salaryMax: row.salary_max ?? null,
    includesAccomAndBills: row.includes_accom_and_bills !== false,
    hideMotelName: false,
    startDate: row.start_date ?? null,
    endDate: row.end_date ?? null,
    datesFlexible: row.dates_flexible === true,
    immediateStart: roster.immediate,
    willingToTrain: row.willing_to_train_pms === true,
    salaryScope: showScope ? (salaryScope as SalaryScope | null) : null,
    computerRequired: row.computer_required ?? [],
    marketingRequired: row.marketing_required ?? [],
  });
}

function toManagerOpening(
  row: OpeningRow,
  shared: boolean,
  cleaningWarning = false,
): ManagerOpening {
  const shown = publicMotelLabel({
    hideMotelName: row.hide_motel_name === true,
    motelName: row.motel_name,
    roomCount: row.room_count ?? null,
    location: row.location,
    state: row.state,
  });
  return {
    id: row.id,
    motelName: shown.title,
    roleType: asRole(row.role_type),
    location: shown.place,
    bookingSystem: row.booking_system,
    summary: row.summary,
    liveIn: row.live_in,
    createdAt: row.created_at,
    shared,
    summaryLines: summaryFromRow(row),
    cleaningWarning,
  };
}

function cleanSkillList(
  values: string[] | undefined,
  allowed: readonly string[],
) {
  const ok = new Set(allowed.map((item) => item.toLowerCase()));
  return [...new Set((values ?? []).map((item) => item.trim()).filter((item) => ok.has(item.toLowerCase())))];
}

function isoDate(value: string | undefined) {
  const text = value?.trim() ?? "";
  if (!text) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return "invalid" as const;
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "invalid" as const;
  }
  return text;
}

function wholeRate(value: string | undefined) {
  const trimmed = value?.replace(/[$,\s]/g, "") ?? "";
  if (!trimmed) return null;
  const amount = Number(trimmed);
  if (!Number.isInteger(amount) || amount < 0) return "invalid" as const;
  return amount;
}

function motelReady(owner: OwnerRow | null) {
  return Boolean(owner?.motel_name.trim()) && isValidAbn(owner?.abn ?? "");
}

async function ownerContext() {
  const session = await requireSession();
  if (!session) return { ok: false as const, error: "Sign in to continue." };

  const signup = await session.supabase
    .from("signups")
    .select("role")
    .eq("email", session.email)
    .eq("role", "owner")
    .maybeSingle();

  if (signup.error || !signup.data) {
    return { ok: false as const, error: "Sign up as a Motel Owner to continue." };
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    console.error("Owner admin client failed:", error);
    return { ok: false as const, error: "Supabase is not configured." };
  }

  const ownerSelect =
    "id, abn, motel_name, suburb, state, full_name, email, kyb_status, room_count, accommodation_type, primary_pms, channel_manager, reception_hours, cleaning_expectations, maintenance_expectations, pets_allowed, restaurant_tasks";
  let ownerResult = await admin
    .from("owner_profiles")
    .select(ownerSelect)
    .eq("user_id", session.userId)
    .maybeSingle();

  if (
    ownerResult.error &&
    /accommodation_type|primary_pms|cleaning_expectations|schema cache/i.test(
      ownerResult.error.message,
    )
  ) {
    ownerResult = await admin
      .from("owner_profiles")
      .select("id, abn, motel_name, suburb, state, full_name, email, kyb_status")
      .eq("user_id", session.userId)
      .maybeSingle();
  }

  if (ownerResult.error) {
    console.error("Owner profile read failed:", ownerResult.error.message);
    return { ok: false as const, error: "Could not load your motel profile." };
  }

  return {
    ok: true as const,
    session,
    admin,
    owner: (ownerResult.data as OwnerRow | null) ?? null,
  };
}

async function readOpenings(
  supabase: SupabaseClient,
  scope: { ownerId: string } | { openOnly: true },
) {
  const run = (columns: string) => {
    let query = supabase
      .from("owner_openings")
      .select(columns)
      .order("created_at", { ascending: false });
    query =
      "ownerId" in scope
        ? query.eq("owner_id", scope.ownerId)
        : query.eq("status", "open");
    return query;
  };

  let rows = await run(OPENING_COLUMNS);
  if (
    rows.error &&
    /computer_required|marketing_required|approval_status|approval_token/i.test(
      rows.error.message,
    )
  ) {
    rows = await run(OPENING_COLUMNS_WORLD);
  }
  if (
    rows.error &&
    /hide_motel_name|start_date|willing_to_train_pms|salary_scope/i.test(
      rows.error.message,
    )
  ) {
    rows = await run(OPENING_COLUMNS_SPEC);
  }
  if (
    rows.error &&
    /placement_category|pay_structure|room_count|open_to_first_role|schema cache/i.test(
      rows.error.message,
    )
  ) {
    const legacy = await run(OPENING_COLUMNS_LEGACY);
    return {
      error: legacy.error,
      data: ((legacy.data ?? []) as unknown as OpeningRow[]).map((row) => ({
        ...row,
        open_to_first_role: true,
      })),
    };
  }

  return {
    error: rows.error,
    data: (rows.data ?? []) as unknown as OpeningRow[],
  };
}

async function emailCounts(admin: SupabaseClient, ids: string[]) {
  const counts = new Map<string, number>();
  if (ids.length === 0) return counts;

  const sent = await admin
    .from("opening_emails")
    .select("opening_id")
    .in("opening_id", ids);

  if (sent.error) {
    console.error("Opening email count failed:", sent.error.message);
    return counts;
  }

  for (const row of sent.data ?? []) {
    const id = row.opening_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

function propertyDefaults(owner: OwnerRow | null): PropertyDefaults {
  if (!owner) return { ...DEFAULT_PROPERTY };
  const accommodation = owner.accommodation_type ?? "";
  const cleaning = owner.cleaning_expectations ?? "";
  const maintenance = owner.maintenance_expectations ?? "";
  const pets = owner.pets_allowed ?? "";
  const restaurant = owner.restaurant_tasks ?? "";
  return {
    roomCount: owner.room_count == null ? "" : String(owner.room_count),
    accommodationType: isAccommodationType(accommodation)
      ? accommodation
      : DEFAULT_PROPERTY.accommodationType,
    primaryPms: owner.primary_pms ?? "",
    channelManager: owner.channel_manager ?? "",
    receptionHours: owner.reception_hours ?? "",
    cleaning: isCleaning(cleaning) ? cleaning : DEFAULT_PROPERTY.cleaning,
    maintenance: isMaintenance(maintenance)
      ? maintenance
      : DEFAULT_PROPERTY.maintenance,
    pets: isPets(pets) ? pets : DEFAULT_PROPERTY.pets,
    restaurant: isRestaurant(restaurant) ? restaurant : DEFAULT_PROPERTY.restaurant,
  };
}

export async function listOwnerOpenings(): Promise<
  ActionResult<{
    openings: OwnerOpening[];
    verified: boolean;
    needsMotel: boolean;
    property: PropertyDefaults;
  }>
> {
  const access = await ownerContext();
  if (!access.ok) return access;

  if (!access.owner) {
    return {
      ok: true,
      data: {
        openings: [],
        verified: false,
        needsMotel: true,
        property: propertyDefaults(null),
      },
    };
  }

  const rows = await readOpenings(access.session.supabase, {
    ownerId: access.owner.id,
  });

  if (rows.error) {
    console.error("Opening list failed:", rows.error.message);
    return {
      ok: false,
      error: missingTable(rows.error.message)
        ? "Run migration 013_owner_openings.sql in Supabase, then try again."
        : "Could not load your roles.",
    };
  }

  const counts = await emailCounts(
    access.admin,
    rows.data.map((row) => row.id),
  );

  return {
    ok: true,
    data: {
      openings: rows.data.map((row) =>
        toOwnerOpening(row, counts.get(row.id) ?? 0),
      ),
      verified: access.owner.kyb_status === "verified",
      needsMotel: !motelReady(access.owner),
      property: propertyDefaults(access.owner),
    },
  };
}

type Candidate = {
  id: string;
  email: string;
  seeking_permanent: boolean;
  seeking_couple: boolean;
  seeking_relief: boolean;
  location: string;
  pms_systems: string[];
  preferred_locations: string[];
  ready: boolean;
  vetted: boolean;
  blocked: boolean;
  firstRole: boolean;
  skipCleaningEmail: boolean;
  skipSkillEmail: boolean;
};

function skillGap(
  row: { computer_skills?: string[] | null; marketing_skills?: string[] | null },
  opening: { computerRequired?: string[]; marketingRequired?: string[] },
) {
  const computer = Array.isArray(row.computer_skills) ? row.computer_skills : null;
  const marketing = Array.isArray(row.marketing_skills) ? row.marketing_skills : null;
  if (
    computer &&
    missingListedSkills(opening.computerRequired ?? [], computer).length > 0
  ) {
    return true;
  }
  if (
    marketing &&
    missingListedSkills(opening.marketingRequired ?? [], marketing).length > 0
  ) {
    return true;
  }
  return false;
}

async function matchingManagers(
  admin: SupabaseClient,
  opening: {
    roleType: OpeningRole;
    location: string;
    bookingSystem: string | null;
    state: string | null;
    willingToTrain: boolean;
    openToFirstRole: boolean;
    computerRequired?: string[];
    marketingRequired?: string[];
    fit: OpeningFit;
  },
  ownerAbn: string | null,
) {
  if (!isValidAbn(ownerAbn ?? "")) return [] as Candidate[];

  let profiles = await admin
    .from("manager_profiles")
    .select(
      "id, email, location, seeking_permanent, seeking_couple, seeking_relief, pms_systems, experience_entries, has_pets, live_in_required, exp_fb_pct, abn_work_ready, min_bedrooms_needed, comfortable_cooking_fb, comfortable_hands_on_cleaning, open_australia_wide, preferred_states, computer_skills, marketing_skills",
    );
  if (
    profiles.error &&
    /abn_work_ready|min_bedrooms_needed|comfortable_cooking_fb|open_australia_wide|preferred_states|computer_skills|marketing_skills|schema cache/i.test(
      profiles.error.message,
    )
  ) {
    profiles = await admin
      .from("manager_profiles")
      .select(
        "id, email, location, seeking_permanent, seeking_couple, seeking_relief, pms_systems, experience_entries, has_pets, live_in_required, exp_fb_pct",
      );
  }
  const [matching, blocks] = await Promise.all([
    admin
      .from("manager_matching")
      .select("manager_email, status, preferred_locations"),
    admin.from("manager_blocklists").select("manager_id, blocked_abn"),
  ]);

  if (profiles.error || matching.error || blocks.error) {
    console.error(
      "Opening match failed:",
      profiles.error?.message ?? matching.error?.message ?? blocks.error?.message,
    );
    return [] as Candidate[];
  }

  const readyByEmail = new Map(
    (matching.data ?? []).map((row) => [
      String(row.manager_email).toLowerCase(),
      {
        ready: row.status === "ready",
        preferred: (row.preferred_locations as string[] | null) ?? [],
      },
    ]),
  );
  const ownerAbnDigits = digitsOnly(ownerAbn ?? "");
  const blockedIds = new Set(
    (blocks.data ?? [])
      .filter(
        (row) =>
          ownerAbnDigits &&
          digitsOnly(String(row.blocked_abn ?? "")) === ownerAbnDigits,
      )
      .map((row) => row.manager_id as string),
  );

  const fitted = (profiles.data ?? []).flatMap((row) => {
    const email = String(row.email ?? "").toLowerCase();
    const prefs = readyByEmail.get(email);
    const places = [String(row.location ?? ""), ...(prefs?.preferred ?? [])];
    const systems = (row.pms_systems as string[] | null) ?? [];
    const flags = {
      seeking_permanent: Boolean(row.seeking_permanent),
      seeking_couple: Boolean(row.seeking_couple),
      seeking_relief: Boolean(row.seeking_relief),
    };
    const firstRole = isFirstManagerRole(
      row.experience_entries as ManagerExperienceEntry[] | null,
    );
    if (!opening.openToFirstRole && firstRole) return [];
    const abnReady = isAbnReady(String(row.abn_work_ready ?? ""))
      ? row.abn_work_ready
      : "yes_have_abn";
    const fitManager: ManagerFit = {
      seekingPermanent: flags.seeking_permanent,
      seekingCouple: flags.seeking_couple,
      seekingRelief: flags.seeking_relief,
      hasPets: Boolean(row.has_pets),
      liveInRequired: Boolean(row.live_in_required),
      minBedrooms: Number(row.min_bedrooms_needed ?? 1) || 0,
      abnWorkReady: abnReady as AbnWorkReady,
      comfortableCooking: Boolean(row.comfortable_cooking_fb),
      foodBeverageExperience: Number(row.exp_fb_pct ?? 0) > 0,
      comfortableHandsOnCleaning: row.comfortable_hands_on_cleaning !== false,
    };
    if (!openingFitsManager(fitManager, opening.fit)) return [];
    if (
      !regionFit({
        openAustraliaWide: row.open_australia_wide === true,
        preferredStates: (row.preferred_states as string[] | null) ?? [],
        postLocation: opening.location,
        postState: opening.state,
        places,
      })
    ) {
      return [];
    }
    if (
      !opening.willingToTrain &&
      !bookingSoftwareFits(systems, opening.bookingSystem)
    ) {
      return [];
    }
    return [
      {
        id: row.id as string,
        email,
        ...flags,
        location: String(row.location ?? ""),
        pms_systems: systems,
        preferred_locations: prefs?.preferred ?? [],
        ready: Boolean(prefs?.ready),
        vetted: false,
        blocked: blockedIds.has(row.id as string),
        firstRole,
        skipCleaningEmail:
          opening.fit.cleaning === "hands_on_daily_cleaning" &&
          row.comfortable_hands_on_cleaning === false,
        skipSkillEmail: skillGap(row, opening),
      },
    ];
  });

  const vetted = await Promise.all(
    fitted.map(async (candidate) => {
      if (candidate.blocked || !candidate.ready) return candidate;
      const status = await admin.rpc("manager_vetting_status", {
        manager_email: candidate.email,
      });
      return {
        ...candidate,
        vetted: !status.error && status.data === "vetted",
      };
    }),
  );

  return vetted;
}

async function saveMotelIdentity(
  access: Extract<Awaited<ReturnType<typeof ownerContext>>, { ok: true }>,
  input: { motelName?: string; abn?: string },
) {
  const currentName = access.owner?.motel_name.trim() ?? "";
  const currentAbn = digitsOnly(access.owner?.abn ?? "");
  const motelName = (input.motelName?.trim() || currentName).trim();
  const abn = digitsOnly(input.abn || currentAbn);

  if (!motelName) return { ok: false as const, error: "Add your motel name." };
  if (!isValidAbn(abn)) {
    return { ok: false as const, error: "Enter a valid 11-digit ABN." };
  }

  if (
    access.owner &&
    motelReady(access.owner) &&
    motelName === currentName &&
    abn === currentAbn
  ) {
    return { ok: true as const, owner: access.owner };
  }

  const saved = access.owner
    ? await access.session.supabase
        .from("owner_profiles")
        .update({
          motel_name: motelName,
          abn,
          updated_at: new Date().toISOString(),
        })
        .eq("id", access.owner.id)
        .select("id, abn, motel_name, suburb, state, full_name, email, kyb_status")
        .single()
    : await access.session.supabase
        .from("owner_profiles")
        .insert({
          user_id: access.session.userId,
          email: access.session.email,
          full_name: "Motel owner",
          motel_name: motelName,
          abn,
          kyb_status: "unverified",
        })
        .select("id, abn, motel_name, suburb, state, full_name, email, kyb_status")
        .single();

  if (saved.error || !saved.data) {
    console.error("Motel identity save failed:", saved.error?.message);
    return { ok: false as const, error: "Could not save your motel name and ABN." };
  }

  const owner = saved.data as OwnerRow;
  if (!isValidAbn(owner.abn ?? "")) {
    return {
      ok: false as const,
      error: "Add your 11-digit ABN before posting a role.",
    };
  }

  return { ok: true as const, owner };
}

export async function postOwnerOpening(input: {
  roleType?: string;
  placementCategory?: string;
  teamPreference?: string;
  location: string;
  bookingSystem: string;
  summary: string;
  liveIn?: boolean;
  openToFirstRole?: boolean;
  motelName?: string;
  abn?: string;
  property?: PropertyDefaults;
  payStructure?: string;
  dailyRateMin?: string;
  dailyRateMax?: string;
  salaryMin?: string;
  salaryMax?: string;
  designatedTimeOff?: boolean;
  rosterNotes?: string;
  computerRequired?: string[];
  marketingRequired?: string[];
  hideMotelName?: boolean;
  startDate?: string;
  endDate?: string;
  datesFlexible?: boolean;
  immediateStart?: boolean;
  willingToTrainPms?: boolean;
  salaryScope?: string;
}): Promise<ActionResult<{ opening: OwnerOpening; emailed: number; matched: number }>> {
  const access = await ownerContext();
  if (!access.ok) return access;

  const requestedPlacement = input.placementCategory ?? "";
  const requestedTeam = input.teamPreference ?? "";
  const requestedPay = input.payStructure ?? "";
  const placement: PlacementCategory = isPlacement(requestedPlacement)
    ? requestedPlacement
    : input.roleType === "relief"
      ? "relief"
      : "permanent";
  const team: TeamPreference = isTeam(requestedTeam)
    ? requestedTeam
    : "no_preference";
  const roleType: OpeningRole =
    placement === "relief" ? "relief" : team === "couple" ? "couple" : "permanent";
  const pay: PayStructure =
    placement === "relief"
      ? "abn_daily"
      : isPay(requestedPay)
        ? requestedPay
        : "salary_super_package";

  const location = input.location.trim();
  const summary = input.summary.trim();
  const bookingSystem =
    !input.bookingSystem || input.bookingSystem === "Any"
      ? null
      : input.bookingSystem.trim();

  if (location.length < 3) {
    return { ok: false, error: "Add the town or region for this role." };
  }
  if (summary.length < 10) {
    return { ok: false, error: "Add a short note about the role." };
  }
  if (summary.length > 600) {
    return { ok: false, error: "Keep the note under 600 characters." };
  }
  const identity = await saveMotelIdentity(access, input);
  if (!identity.ok) return identity;
  const owner = identity.owner;

  if (!isValidAbn(owner.abn ?? "")) {
    return { ok: false, error: "Add your 11-digit ABN before posting a role." };
  }
  if (owner.kyb_status !== "verified") {
    return {
      ok: false,
      error:
        "Your first role listing is free once your motel ownership is verified.",
    };
  }

  const openToFirstRole = input.openToFirstRole !== false;
  const property = input.property ?? propertyDefaults(owner);
  const accommodation: AccommodationType = isAccommodationType(property.accommodationType)
    ? property.accommodationType
    : DEFAULT_PROPERTY.accommodationType;
  const cleaning: CleaningExpectation = isCleaning(property.cleaning)
    ? property.cleaning
    : DEFAULT_PROPERTY.cleaning;
  const maintenance: MaintenanceExpectation = isMaintenance(property.maintenance)
    ? property.maintenance
    : DEFAULT_PROPERTY.maintenance;
  const pets: PetsAllowed = isPets(property.pets) ? property.pets : DEFAULT_PROPERTY.pets;
  const restaurant: RestaurantTasks = isRestaurant(property.restaurant)
    ? property.restaurant
    : DEFAULT_PROPERTY.restaurant;
  const roomCount = Number(property.roomCount);
  const dailyMin = wholeRate(input.dailyRateMin);
  const dailyMax = wholeRate(input.dailyRateMax);
  const salaryMin = wholeRate(input.salaryMin);
  const salaryMax = wholeRate(input.salaryMax);
  if (
    dailyMin === "invalid" ||
    dailyMax === "invalid" ||
    salaryMin === "invalid" ||
    salaryMax === "invalid"
  ) {
    return { ok: false, error: "Enter pay as a whole dollar amount." };
  }
  if (
    dailyMin !== null &&
    dailyMax !== null &&
    dailyMax < dailyMin
  ) {
    return { ok: false, error: "The daily rate range is backwards." };
  }
  if (
    salaryMin !== null &&
    salaryMax !== null &&
    salaryMax < salaryMin
  ) {
    return { ok: false, error: "The salary range is backwards." };
  }
  const immediate = placement === "permanent" && input.immediateStart === true;
  const startDate = immediate ? null : isoDate(input.startDate);
  const endDate = placement === "relief" ? isoDate(input.endDate) : null;
  if (startDate === "invalid" || endDate === "invalid") {
    return { ok: false, error: "Enter the dates as a calendar date." };
  }
  if (startDate && endDate && endDate < startDate) {
    return { ok: false, error: "The end date is before the start date." };
  }
  const requestedScope = input.salaryScope ?? "";
  const salaryScope: SalaryScope =
    pay === "salary_super_package" &&
    (team === "couple" || team === "no_preference")
      ? isSalaryScope(requestedScope)
        ? requestedScope
        : "combined_couple"
      : "single";
  const ownerState = (owner.state ?? "").trim().toUpperCase();
  const noteBody = input.rosterNotes?.trim() ?? "";
  const rosterNotes = immediate
    ? noteBody
      ? `Immediate start\n${noteBody}`
      : "Immediate start"
    : noteBody || null;
  const inserted = await access.session.supabase
    .from("owner_openings")
    .insert({
      owner_id: owner.id,
      motel_name: owner.motel_name.trim(),
      role_type: roleType,
      location,
      booking_system: property.primaryPms.trim() || bookingSystem,
      summary,
      live_in: accommodation !== "none",
      open_to_first_role: openToFirstRole,
      status: "open",
      placement_category: placement,
      team_preference: team,
      accommodation_type: accommodation,
      channel_manager: property.channelManager.trim() || null,
      reception_hours: property.receptionHours.trim() || null,
      cleaning_expectations: cleaning,
      maintenance_expectations: maintenance,
      pets_allowed: pets,
      restaurant_tasks: restaurant,
      pay_structure: pay,
      daily_rate_min: pay === "abn_daily" ? dailyMin : null,
      daily_rate_max: pay === "abn_daily" ? dailyMax : null,
      salary_min: pay === "salary_super_package" ? salaryMin : null,
      salary_max: pay === "salary_super_package" ? salaryMax : null,
      includes_accom_and_bills: pay === "salary_super_package",
      designated_time_off: input.designatedTimeOff !== false,
      roster_notes: rosterNotes,
      room_count: Number.isInteger(roomCount) && roomCount >= 0 ? roomCount : null,
      hide_motel_name: input.hideMotelName === true,
      state: isAuState(ownerState) ? ownerState : null,
      start_date: startDate,
      end_date: endDate,
      dates_flexible: placement === "relief" && input.datesFlexible === true,
      willing_to_train_pms:
        input.willingToTrainPms ?? placement !== "relief",
      salary_scope: salaryScope,
      computer_required: cleanSkillList(input.computerRequired, COMPUTER_SKILLS),
      marketing_required: cleanSkillList(input.marketingRequired, MARKETING_SKILLS),
      approval_status: "approved_live",
      created_by_admin: false,
    })
    .select(OPENING_COLUMNS)
    .single();

  if (inserted.error || !inserted.data) {
    console.error("Opening save failed:", inserted.error?.message);
    return {
      ok: false,
      error: /computer_required|marketing_required|approval_status/i.test(
        inserted.error?.message ?? "",
      )
        ? "Run migration 019_concierge_role_approval.sql in Supabase, then try again."
        : /hide_motel_name|start_date|willing_to_train_pms|salary_scope/i.test(
        inserted.error?.message ?? "",
      )
        ? "Run migration 017_real_world_matching_fixes.sql in Supabase, then try again."
        : /placement_category|pay_structure|room_count|schema cache/i.test(
        inserted.error?.message ?? "",
      )
        ? "Run migration 016_motel_recruitment_specs.sql in Supabase, then try again."
        : /open_to_first_role/i.test(inserted.error?.message ?? "")
        ? "Run migration 015_opening_abn_and_interest.sql in Supabase, then try again."
        : missingTable(inserted.error?.message ?? "")
          ? "Run migration 013_owner_openings.sql in Supabase, then try again."
          : "Could not post this role.",
    };
  }

  const row = inserted.data as OpeningRow;
  const candidates = await matchingManagers(
    access.admin,
    {
      roleType,
      location,
      state: isAuState(ownerState) ? ownerState : null,
      bookingSystem: property.primaryPms.trim() || bookingSystem,
      willingToTrain: input.willingToTrainPms ?? placement !== "relief",
      openToFirstRole,
      fit: {
        placementCategory: placement,
        teamPreference: team,
        petsAllowed: pets,
        accommodationType: accommodation,
        payStructure: pay,
        restaurantTasks: restaurant,
        cleaning,
      },
    },
    owner.abn,
  );
  const recipients = candidates.filter(
    (candidate) =>
      candidate.ready &&
      candidate.vetted &&
      !candidate.blocked &&
      !candidate.skipCleaningEmail &&
      !candidate.skipSkillEmail,
  );

  const origin = await authRedirectOrigin();
  const shown = publicMotelLabel({
    hideMotelName: row.hide_motel_name === true,
    motelName: row.motel_name,
    roomCount: row.room_count ?? null,
    location: row.location,
    state: row.state,
  });
  const mailed = await sendOpeningEmailBatch(
    recipients.map((candidate) => ({
      to: candidate.email,
      motelName: shown.title,
      roleLabel: openingRoleLabel(roleType),
      location: shown.place,
      bookingSystem,
      summary,
      details: summaryFromRow(row),
      url: `${origin}/motel-manager/matching`,
    })),
  );
  const sent = new Set(mailed.sentTo.map((email) => email.toLowerCase()));
  const delivered = recipients.filter((candidate) => sent.has(candidate.email));

  if (delivered.length > 0) {
    const recorded = await access.admin.from("opening_emails").insert(
      delivered.map((candidate) => ({
        opening_id: row.id,
        manager_id: candidate.id,
      })),
    );
    if (recorded.error && !/duplicate|unique/i.test(recorded.error.message)) {
      console.error("Opening email record failed:", recorded.error.message);
    }
  }

  const emailed = delivered.length;

  return {
    ok: true,
    data: {
      opening: toOwnerOpening(row, emailed),
      emailed,
      matched: recipients.length,
    },
  };
}

export async function closeOwnerOpening(
  openingId: string,
): Promise<ActionResult<{ id: string }>> {
  const access = await ownerContext();
  if (!access.ok) return access;
  if (!access.owner) {
    return { ok: false, error: "Save your motel name and ABN before continuing." };
  }

  const closed = await access.session.supabase
    .from("owner_openings")
    .update({ status: "closed", updated_at: new Date().toISOString() })
    .eq("id", openingId)
    .eq("owner_id", access.owner.id)
    .select("id")
    .maybeSingle();

  if (closed.error || !closed.data) {
    console.error("Opening close failed:", closed.error?.message);
    return { ok: false, error: "Could not close this role." };
  }

  return { ok: true, data: { id: closed.data.id as string } };
}

export async function listMatchingOpenings(): Promise<ActionResult<ManagerOpening[]>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const signup = await session.supabase
    .from("signups")
    .select("role")
    .eq("email", session.email)
    .eq("role", "manager")
    .maybeSingle();

  if (signup.error || !signup.data) {
    return { ok: false, error: "Sign up as a Motel Manager to continue." };
  }

  let profile = await session.supabase
    .from("manager_profiles")
    .select(
      "id, location, seeking_permanent, seeking_couple, seeking_relief, pms_systems, experience_entries, has_pets, live_in_required, exp_fb_pct, abn_work_ready, min_bedrooms_needed, comfortable_cooking_fb, comfortable_hands_on_cleaning, open_australia_wide, preferred_states, computer_skills, marketing_skills",
    )
    .eq("email", session.email)
    .maybeSingle();
  if (
    profile.error &&
    /abn_work_ready|min_bedrooms_needed|comfortable_cooking_fb|open_australia_wide|preferred_states|computer_skills|marketing_skills|schema cache/i.test(
      profile.error.message,
    )
  ) {
    profile = await session.supabase
      .from("manager_profiles")
      .select(
        "id, location, seeking_permanent, seeking_couple, seeking_relief, pms_systems, experience_entries, has_pets, live_in_required, exp_fb_pct",
      )
      .eq("email", session.email)
      .maybeSingle();
  }
  const [matching, openings] = await Promise.all([
    session.supabase
      .from("manager_matching")
      .select("preferred_locations")
      .eq("manager_email", session.email)
      .maybeSingle(),
    readOpenings(session.supabase, { openOnly: true }),
  ]);

  if (profile.error || openings.error) {
    console.error(
      "Manager openings failed:",
      profile.error?.message ?? openings.error?.message,
    );
    if (missingTable(openings.error?.message ?? "")) {
      return { ok: true, data: [] };
    }
    return { ok: false, error: "Could not load roles." };
  }

  if (!profile.data) return { ok: true, data: [] };

  const sharedRows = await session.supabase
    .from("unmask_requests")
    .select("owner_id, status")
    .eq("manager_id", profile.data.id)
    .eq("status", "approved");
  const sharedOwners = new Set(
    (sharedRows.data ?? []).map((row) => row.owner_id as string),
  );

  const places = [
    String(profile.data.location ?? ""),
    ...((matching.data?.preferred_locations as string[] | null) ?? []),
  ];
  const systems = (profile.data.pms_systems as string[] | null) ?? [];
  const flags = {
    seeking_permanent: Boolean(profile.data.seeking_permanent),
    seeking_couple: Boolean(profile.data.seeking_couple),
    seeking_relief: Boolean(profile.data.seeking_relief),
  };
  const firstRole = isFirstManagerRole(
    profile.data.experience_entries as ManagerExperienceEntry[] | null,
  );
  const managerFit: ManagerFit = {
    seekingPermanent: flags.seeking_permanent,
    seekingCouple: flags.seeking_couple,
    seekingRelief: flags.seeking_relief,
    hasPets: Boolean(profile.data.has_pets),
    liveInRequired: Boolean(profile.data.live_in_required),
    minBedrooms: Number(profile.data.min_bedrooms_needed ?? (profile.data.live_in_required ? 1 : 0)) || 0,
    abnWorkReady: isAbnReady(String(profile.data.abn_work_ready ?? ""))
      ? profile.data.abn_work_ready
      : "yes_have_abn",
    comfortableCooking: Boolean(profile.data.comfortable_cooking_fb),
    foodBeverageExperience: Number(profile.data.exp_fb_pct ?? 0) > 0,
    comfortableHandsOnCleaning:
      profile.data.comfortable_hands_on_cleaning !== false,
  };
  const preferredStates = (profile.data.preferred_states as string[] | null) ?? [];
  const openAustraliaWide = profile.data.open_australia_wide === true;
  const visible = openings.data.filter((row) => {
    if (row.approval_status && row.approval_status !== "approved_live") return false;
    if (row.open_to_first_role === false && firstRole) return false;
    const fit = openingFitFromRow(row);
    if (!openingFitsManager(managerFit, fit)) return false;
    if (
      !regionFit({
        openAustraliaWide,
        preferredStates,
        postLocation: row.location,
        postState: row.state ?? null,
        places,
      })
    ) {
      return false;
    }
    if (row.willing_to_train_pms === true) return true;
    return bookingSoftwareFits(systems, row.booking_system);
  });

  return {
    ok: true,
    data: visible.map((row) => {
      const opening = toManagerOpening(
        row,
        sharedOwners.has(row.owner_id),
        row.cleaning_expectations === "hands_on_daily_cleaning" &&
          profile.data?.comfortable_hands_on_cleaning === false,
      );
      const computerKnown = Array.isArray(profile.data?.computer_skills)
        ? profile.data.computer_skills
        : null;
      const marketingKnown = Array.isArray(profile.data?.marketing_skills)
        ? profile.data.marketing_skills
        : null;
      const gaps = [
        ...(computerKnown
          ? missingListedSkills(row.computer_required ?? [], computerKnown)
          : []),
        ...(marketingKnown
          ? missingListedSkills(row.marketing_required ?? [], marketingKnown)
          : []),
      ];
      return {
        ...opening,
        skillWarning: gaps.length > 0 ? `Also needed: ${gaps.join(", ")}` : null,
      };
    }),
  };
}

export async function notifyMatchingManagers(openingId: string) {
  if (!PROFILE_ID_RE.test(openingId)) return { emailed: 0 };
  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    console.error("Opening alert admin failed:", error);
    return { emailed: 0 };
  }

  const loaded = await admin
    .from("owner_openings")
    .select(OPENING_COLUMNS)
    .eq("id", openingId)
    .maybeSingle();
  if (loaded.error || !loaded.data) return { emailed: 0 };
  const row = loaded.data as OpeningRow;
  if (row.status !== "open") return { emailed: 0 };
  if (row.approval_status && row.approval_status !== "approved_live") return { emailed: 0 };

  const owner = await admin
    .from("owner_profiles")
    .select("abn")
    .eq("id", row.owner_id)
    .maybeSingle();
  const fit = openingFitFromRow(row);
  const candidates = await matchingManagers(
    admin,
    {
      roleType: asRole(row.role_type),
      location: row.location,
      state: row.state ?? null,
      bookingSystem: row.booking_system,
      willingToTrain: row.willing_to_train_pms === true,
      openToFirstRole: row.open_to_first_role !== false,
      computerRequired: row.computer_required ?? [],
      marketingRequired: row.marketing_required ?? [],
      fit,
    },
    owner.data?.abn ?? null,
  );
  const recipients = candidates.filter(
    (candidate) =>
      candidate.ready &&
      candidate.vetted &&
      !candidate.blocked &&
      !candidate.skipCleaningEmail &&
      !candidate.skipSkillEmail,
  );
  const origin = await authRedirectOrigin();
  const shown = publicMotelLabel({
    hideMotelName: row.hide_motel_name === true,
    motelName: row.motel_name,
    roomCount: row.room_count ?? null,
    location: row.location,
    state: row.state,
  });
  const mailed = await sendOpeningEmailBatch(
    recipients.map((candidate) => ({
      to: candidate.email,
      motelName: shown.title,
      roleLabel: openingRoleLabel(asRole(row.role_type)),
      location: shown.place,
      bookingSystem: row.booking_system,
      summary: row.summary,
      details: summaryFromRow(row),
      url: `${origin}/motel-manager/matching`,
    })),
  );
  const sent = new Set(mailed.sentTo.map((email) => email.toLowerCase()));
  const delivered = recipients.filter((candidate) => sent.has(candidate.email));
  if (delivered.length > 0) {
    const recorded = await admin.from("opening_emails").insert(
      delivered.map((candidate) => ({
        opening_id: row.id,
        manager_id: candidate.id,
      })),
    );
    if (recorded.error && !/duplicate|unique/i.test(recorded.error.message)) {
      console.error("Opening email record failed:", recorded.error.message);
    }
  }
  return { emailed: delivered.length };
}

export async function expressInterest(
  openingId: string,
): Promise<ActionResult<{ shared: true }>> {
  if (!PROFILE_ID_RE.test(openingId)) {
    return { ok: false, error: "That role could not be found." };
  }

  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const signup = await session.supabase
    .from("signups")
    .select("role")
    .eq("email", session.email)
    .eq("role", "manager")
    .maybeSingle();

  if (signup.error || !signup.data) {
    return { ok: false, error: "Sign up as a Motel Manager to continue." };
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    console.error("Interest admin client failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }

  const profile = await session.supabase
    .from("manager_profiles")
    .select("id, full_name, experience_entries")
    .eq("email", session.email)
    .maybeSingle();

  if (profile.error || !profile.data) {
    return { ok: false, error: "Finish your profile before you apply." };
  }

  const vetting = await admin.rpc("manager_vetting_status", {
    manager_email: session.email,
  });
  if (vetting.error || vetting.data !== "vetted") {
    return {
      ok: false,
      error: "Finish verification before you share your profile.",
    };
  }

  const openingResult = await admin
    .from("owner_openings")
    .select(
      "id, owner_id, role_type, location, status, open_to_first_role",
    )
    .eq("id", openingId)
    .maybeSingle();

  const opening =
    openingResult.error &&
    /open_to_first_role|schema cache/i.test(openingResult.error.message)
      ? await admin
          .from("owner_openings")
          .select("id, owner_id, role_type, location, status")
          .eq("id", openingId)
          .maybeSingle()
      : openingResult;

  if (opening.error || !opening.data || opening.data.status !== "open") {
    return { ok: false, error: "That role is no longer open." };
  }

  const openToFirstRole =
    "open_to_first_role" in opening.data
      ? opening.data.open_to_first_role !== false
      : true;
  if (
    !openToFirstRole &&
    isFirstManagerRole(
      profile.data.experience_entries as ManagerExperienceEntry[] | null,
    )
  ) {
    return { ok: false, error: "This role is for experienced managers." };
  }

  const owner = await admin
    .from("owner_profiles")
    .select("id, email, abn")
    .eq("id", opening.data.owner_id)
    .maybeSingle();

  if (owner.error || !owner.data || !isValidAbn(owner.data.abn ?? "")) {
    return { ok: false, error: "This role is not available yet." };
  }

  const blocks = await admin
    .from("manager_blocklists")
    .select("blocked_abn")
    .eq("manager_id", profile.data.id);

  if (blocks.error) {
    console.error("Interest blocklist failed:", blocks.error.message);
    return { ok: false, error: "Could not check this role." };
  }

  const ownerAbn = digitsOnly(owner.data.abn ?? "");
  const blocked = (blocks.data ?? []).some(
    (row) => digitsOnly(String(row.blocked_abn ?? "")) === ownerAbn,
  );
  if (blocked) {
    return { ok: false, error: "This role is not available to you." };
  }

  const roleLabel = openingRoleLabel(asRole(String(opening.data.role_type)));
  const existing = await admin
    .from("unmask_requests")
    .select("id")
    .eq("manager_id", profile.data.id)
    .eq("owner_id", owner.data.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing.error) {
    console.error("Interest lookup failed:", existing.error.message);
    return { ok: false, error: "Could not share your profile." };
  }

  const patch = {
    status: "approved",
    role_offered: roleLabel,
    opening_id: opening.data.id,
    updated_at: new Date().toISOString(),
  };
  const saved = existing.data
    ? await admin.from("unmask_requests").update(patch).eq("id", existing.data.id)
    : await admin.from("unmask_requests").insert({
        ...patch,
        manager_id: profile.data.id,
        owner_id: owner.data.id,
      });

  if (saved.error && /opening_id|schema cache/i.test(saved.error.message)) {
    const { opening_id: _openingId, ...withoutRole } = patch;
    const retried = existing.data
      ? await admin
          .from("unmask_requests")
          .update(withoutRole)
          .eq("id", existing.data.id)
      : await admin.from("unmask_requests").insert({
          ...withoutRole,
          manager_id: profile.data.id,
          owner_id: owner.data.id,
        });
    if (retried.error) {
      console.error("Interest save failed:", retried.error.message);
      return {
        ok: false,
        error:
          "Run migration 015_opening_abn_and_interest.sql in Supabase, then try again.",
      };
    }
  } else if (saved.error) {
    console.error("Interest save failed:", saved.error.message);
    return { ok: false, error: "Could not share your profile." };
  }

  if (owner.data.email) {
    const origin = await authRedirectOrigin();
    const mailed = await sendInterestEmail({
      to: owner.data.email,
      managerName: profile.data.full_name || "A motel manager",
      roleLabel,
      town: String(opening.data.location),
      url: `${origin}/motel-owner/browse`,
    });
    if (!mailed.ok) {
      return {
        ok: false,
        error: "Your profile was shared, but the owner email could not be sent.",
      };
    }
  }

  return { ok: true, data: { shared: true } };
}
