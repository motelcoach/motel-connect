"use server";

import {
  authRedirectOrigin,
  ownerBrowseMagicLink,
  rememberRole,
} from "@/lib/auth/magic-link";
import { requireAdmin } from "@/lib/admin-access";
import { digitsOnly, isValidAbn } from "@/lib/abr";
import { notifyMatchingManagers } from "@/app/actions/openings";
import { isAuState } from "@/lib/opening-match";
import {
  COMPUTER_SKILLS,
  DEFAULT_PROPERTY,
  MARKETING_SKILLS,
  isAccommodationType,
  isCleaning,
  isMaintenance,
  isPay,
  isPets,
  isPlacement,
  isRestaurant,
  isSalaryScope,
  isTeam,
  type PayStructure,
  type PlacementCategory,
  type PropertyDefaults,
  type SalaryScope,
  type TeamPreference,
} from "@/lib/recruitment";
import { sendRoleApprovalEmail } from "@/lib/resend";
import { PROFILE_ID_RE } from "@/lib/owner-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/types";

export type ConciergeDraftInput = {
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  motelName: string;
  abn: string;
  location: string;
  state: string;
  summary: string;
  placementCategory: string;
  teamPreference: string;
  payStructure?: string;
  property: PropertyDefaults;
  hideMotelName?: boolean;
  openToFirstRole?: boolean;
  startDate?: string;
  endDate?: string;
  datesFlexible?: boolean;
  immediateStart?: boolean;
  willingToTrainPms?: boolean;
  salaryScope?: string;
  dailyRateMin?: string;
  dailyRateMax?: string;
  salaryMin?: string;
  salaryMax?: string;
  designatedTimeOff?: boolean;
  rosterNotes?: string;
  computerRequired?: string[];
  marketingRequired?: string[];
};

export type ConciergeReview = {
  token: string;
  status: "draft_pending_owner" | "approved_live" | "closed";
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  motelName: string;
  abn: string;
  location: string;
  state: string;
  summary: string;
  placementCategory: PlacementCategory;
  teamPreference: TeamPreference;
  payStructure: PayStructure;
  property: PropertyDefaults;
  hideMotelName: boolean;
  openToFirstRole: boolean;
  startDate: string;
  endDate: string;
  datesFlexible: boolean;
  immediateStart: boolean;
  willingToTrain: boolean;
  salaryScope: SalaryScope;
  dailyRateMin: string;
  dailyRateMax: string;
  salaryMin: string;
  salaryMax: string;
  designatedTimeOff: boolean;
  rosterNotes: string;
  computerRequired: string[];
  marketingRequired: string[];
  live: boolean;
};

function firstName(value: string) {
  return value.trim().split(/\s+/)[0] || "there";
}

function cleanEmail(value: string) {
  return value.trim().toLowerCase();
}

function wholeRate(value: string | undefined) {
  const trimmed = value?.replace(/[$,\s]/g, "") ?? "";
  if (!trimmed) return null;
  const amount = Number(trimmed);
  if (!Number.isInteger(amount) || amount < 0) return "invalid" as const;
  return amount;
}

function listed(values: string[] | undefined, allowed: readonly string[]) {
  const ok = new Set(allowed.map((item) => item.toLowerCase()));
  return [
    ...new Set(
      (values ?? [])
        .map((item) => item.trim())
        .filter((item) => ok.has(item.toLowerCase())),
    ),
  ];
}

function adminClient() {
  try {
    return createSupabaseAdminClient();
  } catch (error) {
    console.error("Concierge admin client failed:", error);
    return null;
  }
}

export async function createConciergeRole(
  input: ConciergeDraftInput,
): Promise<ActionResult<{ token: string; devUrl: string | null }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This review desk is limited to admins." };

  const clientName = input.clientName.trim();
  const clientEmail = cleanEmail(input.clientEmail);
  const clientPhone = input.clientPhone?.trim() || null;
  const motelName = input.motelName.trim();
  const abn = digitsOnly(input.abn);
  const location = input.location.trim();
  const state = input.state.trim().toUpperCase();
  const summary = input.summary.trim();

  if (clientName.length < 2) return { ok: false, error: "Add the client's full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
    return { ok: false, error: "Enter the client's email." };
  }
  if (motelName.length < 2) return { ok: false, error: "Add the motel name." };
  if (!isValidAbn(abn)) return { ok: false, error: "Enter a valid 11-digit ABN." };
  if (!isAuState(state)) return { ok: false, error: "Choose the state." };
  if (location.length < 3) return { ok: false, error: "Add the town or region." };
  if (summary.length < 10) return { ok: false, error: "Add a short note about the role." };
  if (
    [input.dailyRateMin, input.dailyRateMax, input.salaryMin, input.salaryMax].some(
      (value) => wholeRate(value) === "invalid",
    )
  ) {
    return { ok: false, error: "Enter pay as a whole dollar amount." };
  }

  const placement: PlacementCategory = isPlacement(input.placementCategory)
    ? input.placementCategory
    : "permanent";
  const team: TeamPreference = isTeam(input.teamPreference)
    ? input.teamPreference
    : "no_preference";
  const pay: PayStructure =
    placement === "relief"
      ? "abn_daily"
      : isPay(input.payStructure ?? "")
        ? (input.payStructure as PayStructure)
        : "salary_super_package";
  const property = input.property ?? DEFAULT_PROPERTY;
  const accommodation = isAccommodationType(property.accommodationType)
    ? property.accommodationType
    : DEFAULT_PROPERTY.accommodationType;
  const roomCount = Number(property.roomCount);
  const roleType =
    placement === "relief" ? "relief" : team === "couple" ? "couple" : "permanent";
  const immediate = placement === "permanent" && input.immediateStart === true;
  const noteBody = input.rosterNotes?.trim() ?? "";
  const rosterNotes = immediate
    ? noteBody
      ? `Immediate start\n${noteBody}`
      : "Immediate start"
    : noteBody || null;
  const salaryScope: SalaryScope =
    pay === "salary_super_package" &&
    (team === "couple" || team === "no_preference") &&
    isSalaryScope(input.salaryScope ?? "")
      ? input.salaryScope === "single"
        ? "single"
        : "combined_couple"
      : "single";

  const admin = adminClient();
  if (!admin) return { ok: false, error: "Supabase is not configured." };

  const existing = await admin
    .from("owner_profiles")
    .select("id, user_id")
    .ilike("email", clientEmail)
    .maybeSingle();
  if (existing.error && /owner_profiles_email_lower|user_id/i.test(existing.error.message)) {
    return {
      ok: false,
      error: "Run migration 019_concierge_role_approval.sql in Supabase, then try again.",
    };
  }
  if (existing.error) {
    console.error("Concierge owner lookup failed:", existing.error.message);
    return { ok: false, error: "Could not prepare the client profile." };
  }

  const profileFields = {
    email: clientEmail,
    full_name: clientName,
    phone: clientPhone,
    motel_name: motelName,
    abn,
    suburb: location,
    state,
    room_count: Number.isInteger(roomCount) && roomCount >= 0 ? roomCount : null,
    accommodation_type: accommodation,
    primary_pms: property.primaryPms.trim() || null,
    channel_manager: property.channelManager.trim() || null,
    reception_hours: property.receptionHours.trim() || null,
    cleaning_expectations: isCleaning(property.cleaning)
      ? property.cleaning
      : DEFAULT_PROPERTY.cleaning,
    maintenance_expectations: isMaintenance(property.maintenance)
      ? property.maintenance
      : DEFAULT_PROPERTY.maintenance,
    pets_allowed: isPets(property.pets) ? property.pets : DEFAULT_PROPERTY.pets,
    restaurant_tasks: isRestaurant(property.restaurant)
      ? property.restaurant
      : DEFAULT_PROPERTY.restaurant,
    updated_at: new Date().toISOString(),
  };

  const savedOwner = existing.data
    ? await admin.from("owner_profiles").update(profileFields).eq("id", existing.data.id).select("id").single()
    : await admin
        .from("owner_profiles")
        .insert({
          ...profileFields,
          user_id: null,
          kyb_status: "unverified",
        })
        .select("id")
        .single();

  if (savedOwner.error || !savedOwner.data) {
    console.error("Concierge profile save failed:", savedOwner.error?.message);
    return {
      ok: false,
      error: /user_id|null value/i.test(savedOwner.error?.message ?? "")
        ? "Run migration 019_concierge_role_approval.sql in Supabase, then try again."
        : "Could not save the client profile.",
    };
  }

  const inserted = await admin
    .from("owner_openings")
    .insert({
      owner_id: savedOwner.data.id,
      motel_name: motelName,
      role_type: roleType,
      location,
      booking_system: property.primaryPms.trim() || null,
      summary,
      live_in: accommodation !== "none",
      open_to_first_role: input.openToFirstRole !== false,
      status: "open",
      placement_category: placement,
      team_preference: team,
      accommodation_type: accommodation,
      channel_manager: property.channelManager.trim() || null,
      reception_hours: property.receptionHours.trim() || null,
      cleaning_expectations: profileFields.cleaning_expectations,
      maintenance_expectations: profileFields.maintenance_expectations,
      pets_allowed: profileFields.pets_allowed,
      restaurant_tasks: profileFields.restaurant_tasks,
      pay_structure: pay,
      daily_rate_min: pay === "abn_daily" ? wholeRate(input.dailyRateMin) : null,
      daily_rate_max: pay === "abn_daily" ? wholeRate(input.dailyRateMax) : null,
      salary_min: pay === "salary_super_package" ? wholeRate(input.salaryMin) : null,
      salary_max: pay === "salary_super_package" ? wholeRate(input.salaryMax) : null,
      includes_accom_and_bills: pay === "salary_super_package",
      designated_time_off: input.designatedTimeOff !== false,
      roster_notes: rosterNotes,
      room_count: profileFields.room_count,
      hide_motel_name: input.hideMotelName === true,
      state,
      start_date: immediate ? null : input.startDate?.trim() || null,
      end_date: placement === "relief" ? input.endDate?.trim() || null : null,
      dates_flexible: placement === "relief" && input.datesFlexible === true,
      willing_to_train_pms: input.willingToTrainPms ?? placement !== "relief",
      salary_scope: salaryScope,
      computer_required: listed(input.computerRequired, COMPUTER_SKILLS),
      marketing_required: listed(input.marketingRequired, MARKETING_SKILLS),
      approval_status: "draft_pending_owner",
      client_email: clientEmail,
      client_name: clientName,
      created_by_admin: true,
    })
    .select("approval_token")
    .single();

  if (inserted.error || !inserted.data?.approval_token) {
    console.error("Concierge role save failed:", inserted.error?.message);
    return {
      ok: false,
      error: /approval_status|approval_token|computer_required/i.test(
        inserted.error?.message ?? "",
      )
        ? "Run migration 019_concierge_role_approval.sql in Supabase, then try again."
        : "Could not save the draft role.",
    };
  }

  const token = String(inserted.data.approval_token);
  const origin = await authRedirectOrigin();
  const url = `${origin}/approve-role/${token}`;
  const mailed = await sendRoleApprovalEmail({
    to: clientEmail,
    firstName: firstName(clientName),
    motelName,
    url,
  });
  if (!mailed.ok) return { ok: false, error: mailed.error };

  return {
    ok: true,
    data: { token, devUrl: mailed.devMode ? url : null },
  };
}

export async function getConciergeReview(token: string): Promise<ConciergeReview | null> {
  if (!PROFILE_ID_RE.test(token)) return null;
  const admin = adminClient();
  if (!admin) return null;

  const opening = await admin
    .from("owner_openings")
    .select(
      "id, owner_id, motel_name, role_type, location, booking_system, summary, live_in, open_to_first_role, status, placement_category, team_preference, accommodation_type, channel_manager, reception_hours, cleaning_expectations, maintenance_expectations, pets_allowed, restaurant_tasks, pay_structure, daily_rate_min, daily_rate_max, salary_min, salary_max, designated_time_off, roster_notes, room_count, hide_motel_name, state, start_date, end_date, dates_flexible, willing_to_train_pms, salary_scope, computer_required, marketing_required, approval_status, approval_token, client_email, client_name",
    )
    .eq("approval_token", token)
    .maybeSingle();
  if (opening.error || !opening.data) return null;

  const owner = await admin
    .from("owner_profiles")
    .select("full_name, email, phone, abn, motel_name")
    .eq("id", opening.data.owner_id)
    .maybeSingle();

  const row = opening.data;
  const placement: PlacementCategory = isPlacement(row.placement_category ?? "")
    ? row.placement_category
    : row.role_type === "relief"
      ? "relief"
      : "permanent";
  const notes = String(row.roster_notes ?? "");
  const immediate =
    placement === "permanent" &&
    (notes === "Immediate start" || notes.startsWith("Immediate start\n"));
  const status = row.approval_status === "draft_pending_owner" ||
    row.approval_status === "closed"
    ? row.approval_status
    : "approved_live";

  return {
    token,
    status,
    clientName: row.client_name || owner.data?.full_name || "",
    clientEmail: row.client_email || owner.data?.email || "",
    clientPhone: owner.data?.phone ?? "",
    motelName: row.motel_name,
    abn: owner.data?.abn ?? "",
    location: row.location,
    state: row.state ?? "",
    summary: row.summary,
    placementCategory: placement,
    teamPreference: isTeam(row.team_preference ?? "")
      ? row.team_preference
      : "no_preference",
    payStructure: isPay(row.pay_structure ?? "")
      ? row.pay_structure
      : placement === "relief"
        ? "abn_daily"
        : "salary_super_package",
    property: {
      roomCount: row.room_count == null ? "" : String(row.room_count),
      accommodationType: isAccommodationType(row.accommodation_type ?? "")
        ? row.accommodation_type
        : DEFAULT_PROPERTY.accommodationType,
      primaryPms: row.booking_system ?? "",
      channelManager: row.channel_manager ?? "",
      receptionHours: row.reception_hours ?? "",
      cleaning: isCleaning(row.cleaning_expectations ?? "")
        ? row.cleaning_expectations
        : DEFAULT_PROPERTY.cleaning,
      maintenance: isMaintenance(row.maintenance_expectations ?? "")
        ? row.maintenance_expectations
        : DEFAULT_PROPERTY.maintenance,
      pets: isPets(row.pets_allowed ?? "") ? row.pets_allowed : DEFAULT_PROPERTY.pets,
      restaurant: isRestaurant(row.restaurant_tasks ?? "")
        ? row.restaurant_tasks
        : DEFAULT_PROPERTY.restaurant,
    },
    hideMotelName: row.hide_motel_name === true,
    openToFirstRole: row.open_to_first_role !== false,
    startDate: row.start_date ?? "",
    endDate: row.end_date ?? "",
    datesFlexible: row.dates_flexible === true,
    immediateStart: immediate,
    willingToTrain: row.willing_to_train_pms !== false,
    salaryScope: isSalaryScope(row.salary_scope ?? "")
      ? row.salary_scope
      : "combined_couple",
    dailyRateMin: row.daily_rate_min == null ? "" : String(row.daily_rate_min),
    dailyRateMax: row.daily_rate_max == null ? "" : String(row.daily_rate_max),
    salaryMin: row.salary_min == null ? "" : String(row.salary_min),
    salaryMax: row.salary_max == null ? "" : String(row.salary_max),
    designatedTimeOff: row.designated_time_off !== false,
    rosterNotes: immediate
      ? notes.replace(/^Immediate start\n?/, "")
      : notes,
    computerRequired: row.computer_required ?? [],
    marketingRequired: row.marketing_required ?? [],
    live: status === "approved_live",
  };
}

export async function approveConciergeRole(
  input: ConciergeDraftInput & { token: string },
): Promise<ActionResult<{ live: true }>> {
  if (!PROFILE_ID_RE.test(input.token)) {
    return { ok: false, error: "This approval link is not valid." };
  }
  const admin = adminClient();
  if (!admin) return { ok: false, error: "Supabase is not configured." };

  const current = await getConciergeReview(input.token);
  if (!current) return { ok: false, error: "This approval link is not valid." };
  if (current.live) return { ok: true, data: { live: true } };
  if (current.status === "closed") {
    return { ok: false, error: "This role has been closed." };
  }

  const motelName = input.motelName.trim();
  const abn = digitsOnly(input.abn);
  const location = input.location.trim();
  const state = input.state.trim().toUpperCase();
  const summary = input.summary.trim();
  if (!isValidAbn(abn)) return { ok: false, error: "Enter a valid 11-digit ABN." };
  if (location.length < 3) return { ok: false, error: "Add the town or region." };
  if (summary.length < 10) return { ok: false, error: "Add a short note about the role." };
  if (!isAuState(state)) return { ok: false, error: "Choose the state." };
  if (
    [input.dailyRateMin, input.dailyRateMax, input.salaryMin, input.salaryMax].some(
      (value) => wholeRate(value) === "invalid",
    )
  ) {
    return { ok: false, error: "Enter pay as a whole dollar amount." };
  }

  const opening = await admin
    .from("owner_openings")
    .select("id, owner_id, approval_status")
    .eq("approval_token", input.token)
    .maybeSingle();
  if (opening.error || !opening.data) {
    return { ok: false, error: "This approval link is not valid." };
  }
  if (opening.data.approval_status === "approved_live") {
    return { ok: true, data: { live: true } };
  }

  const placement: PlacementCategory = isPlacement(input.placementCategory)
    ? input.placementCategory
    : "permanent";
  const team: TeamPreference = isTeam(input.teamPreference)
    ? input.teamPreference
    : "no_preference";
  const pay: PayStructure =
    placement === "relief"
      ? "abn_daily"
      : isPay(input.payStructure ?? "")
        ? (input.payStructure as PayStructure)
        : "salary_super_package";
  const property = input.property;
  const accommodation = isAccommodationType(property.accommodationType)
    ? property.accommodationType
    : DEFAULT_PROPERTY.accommodationType;
  const roomCount = Number(property.roomCount);
  const roleType =
    placement === "relief" ? "relief" : team === "couple" ? "couple" : "permanent";
  const immediate = placement === "permanent" && input.immediateStart === true;
  const noteBody = input.rosterNotes?.trim() ?? "";
  const rosterNotes = immediate
    ? noteBody
      ? `Immediate start\n${noteBody}`
      : "Immediate start"
    : noteBody || null;

  const profileFields = {
    full_name: input.clientName.trim() || current.clientName,
    phone: input.clientPhone?.trim() || null,
    motel_name: motelName,
    abn,
    suburb: location,
    state,
    room_count: Number.isInteger(roomCount) && roomCount >= 0 ? roomCount : null,
    accommodation_type: accommodation,
    primary_pms: property.primaryPms.trim() || null,
    channel_manager: property.channelManager.trim() || null,
    reception_hours: property.receptionHours.trim() || null,
    cleaning_expectations: isCleaning(property.cleaning)
      ? property.cleaning
      : DEFAULT_PROPERTY.cleaning,
    maintenance_expectations: isMaintenance(property.maintenance)
      ? property.maintenance
      : DEFAULT_PROPERTY.maintenance,
    pets_allowed: isPets(property.pets) ? property.pets : DEFAULT_PROPERTY.pets,
    restaurant_tasks: isRestaurant(property.restaurant)
      ? property.restaurant
      : DEFAULT_PROPERTY.restaurant,
    updated_at: new Date().toISOString(),
  };

  const profileSaved = await admin
    .from("owner_profiles")
    .update(profileFields)
    .eq("id", opening.data.owner_id);
  if (profileSaved.error) {
    console.error("Concierge profile update failed:", profileSaved.error.message);
    return { ok: false, error: "Could not save the motel details." };
  }

  const published = await admin
    .from("owner_openings")
    .update({
      motel_name: motelName,
      role_type: roleType,
      location,
      booking_system: property.primaryPms.trim() || null,
      summary,
      live_in: accommodation !== "none",
      open_to_first_role: input.openToFirstRole !== false,
      status: "open",
      placement_category: placement,
      team_preference: team,
      accommodation_type: accommodation,
      channel_manager: property.channelManager.trim() || null,
      reception_hours: property.receptionHours.trim() || null,
      cleaning_expectations: profileFields.cleaning_expectations,
      maintenance_expectations: profileFields.maintenance_expectations,
      pets_allowed: profileFields.pets_allowed,
      restaurant_tasks: profileFields.restaurant_tasks,
      pay_structure: pay,
      daily_rate_min: pay === "abn_daily" ? wholeRate(input.dailyRateMin) : null,
      daily_rate_max: pay === "abn_daily" ? wholeRate(input.dailyRateMax) : null,
      salary_min: pay === "salary_super_package" ? wholeRate(input.salaryMin) : null,
      salary_max: pay === "salary_super_package" ? wholeRate(input.salaryMax) : null,
      designated_time_off: input.designatedTimeOff !== false,
      roster_notes: rosterNotes,
      room_count: profileFields.room_count,
      hide_motel_name: input.hideMotelName === true,
      state,
      start_date: immediate ? null : input.startDate?.trim() || null,
      end_date: placement === "relief" ? input.endDate?.trim() || null : null,
      dates_flexible: placement === "relief" && input.datesFlexible === true,
      willing_to_train_pms: input.willingToTrainPms === true,
      salary_scope: isSalaryScope(input.salaryScope ?? "")
        ? input.salaryScope
        : "combined_couple",
      computer_required: listed(input.computerRequired, COMPUTER_SKILLS),
      marketing_required: listed(input.marketingRequired, MARKETING_SKILLS),
      approval_status: "approved_live",
      approved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", opening.data.id)
    .eq("approval_status", "draft_pending_owner")
    .select("id");

  if (published.error) {
    console.error("Concierge publish failed:", published.error.message);
    return { ok: false, error: "Could not publish this role." };
  }

  if ((published.data ?? []).length > 0) {
    await notifyMatchingManagers(opening.data.id);
  }
  return { ok: true, data: { live: true } };
}

export async function finishConciergeProfile(
  formData: FormData,
): Promise<ActionResult<{ url: string }>> {
  const token = String(formData.get("token") ?? "");
  if (!PROFILE_ID_RE.test(token)) {
    return { ok: false, error: "This approval link is not valid." };
  }
  const admin = adminClient();
  if (!admin) return { ok: false, error: "Supabase is not configured." };

  const review = await getConciergeReview(token);
  if (!review?.live) {
    return { ok: false, error: "Approve the role before opening your owner profile." };
  }

  const skip = formData.get("skip") === "true";
  const fullName = String(formData.get("fullName") ?? "").trim() || review.clientName;
  const phone = String(formData.get("phone") ?? "").trim();
  const motelName = String(formData.get("motelName") ?? "").trim() || review.motelName;
  const abn = digitsOnly(String(formData.get("abn") ?? "")) || digitsOnly(review.abn);
  if (!skip && !isValidAbn(abn)) {
    return { ok: false, error: "Enter a valid 11-digit ABN." };
  }

  const opening = await admin
    .from("owner_openings")
    .select("owner_id")
    .eq("approval_token", token)
    .maybeSingle();
  if (opening.error || !opening.data) {
    return { ok: false, error: "This approval link is not valid." };
  }

  const email = cleanEmail(review.clientEmail);
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  if (
    created.error &&
    !/already|registered|exists/i.test(created.error.message)
  ) {
    console.error("Concierge user create failed:", created.error.message);
    return { ok: false, error: "Could not open the owner profile." };
  }

  const linked = await ownerBrowseMagicLink(email);
  if (!linked.ok) return { ok: false, error: "Could not sign you in." };
  const resolvedUserId = created.data.user?.id || linked.userId;

  const file = formData.get("rates");
  let ratesPath: string | null = null;
  if (!skip && file instanceof File && file.size > 0) {
    if (file.size > 10 * 1024 * 1024) {
      return { ok: false, error: "That file is over the 10 MB limit." };
    }
    const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";
    ratesPath = `${resolvedUserId}/council-rates-${Date.now()}.${extension}`;
    const uploaded = await admin.storage
      .from("verification-docs")
      .upload(ratesPath, file, {
        contentType: file.type || "application/pdf",
        upsert: false,
      });
    if (uploaded.error) {
      console.error("Council rates upload failed:", uploaded.error.message);
      return { ok: false, error: "The rates notice could not be saved." };
    }
  }

  const owner = await admin
    .from("owner_profiles")
    .select("id, user_id, kyb_status")
    .eq("id", opening.data.owner_id)
    .maybeSingle();
  if (owner.error || !owner.data) {
    return { ok: false, error: "Could not find the motel profile." };
  }
  if (owner.data.user_id && owner.data.user_id !== resolvedUserId) {
    return { ok: false, error: "This motel profile is already linked to another login." };
  }

  const saved = await admin
    .from("owner_profiles")
    .update({
      user_id: resolvedUserId,
      email,
      full_name: fullName,
      phone: phone || null,
      motel_name: motelName,
      abn,
      ...(ratesPath
        ? {
            council_rates_doc_path: ratesPath,
            kyb_status: owner.data.kyb_status === "verified" ? "verified" : "pending",
          }
        : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", owner.data.id);
  if (saved.error) {
    console.error("Concierge claim failed:", saved.error.message);
    return { ok: false, error: "Could not save the owner profile." };
  }

  const signup = await admin.from("signups").upsert(
    { email, role: "owner" },
    { onConflict: "email,role" },
  );
  if (signup.error) {
    console.error("Owner signup link failed:", signup.error.message);
    return { ok: false, error: "Could not finish the owner login." };
  }

  await rememberRole("owner");
  return { ok: true, data: { url: linked.loginUrl } };
}
