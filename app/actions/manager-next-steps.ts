"use server";

import { revalidatePath } from "next/cache";
import { lookupAustralianBusiness } from "@/app/actions/abr";
import { loadCapabilityBenchmarks } from "@/lib/capability-benchmarks";
import { siteOrigin } from "@/lib/auth/magic-link";
import { requireSession } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { digitsOnly, isValidAbn } from "@/lib/abr";
import { isFirstManagerRole } from "@/lib/first-role";
import { bedroomsForNeed } from "@/lib/recruitment";
import { sendVouchEmail } from "@/lib/resend";
import type {
  ActionResult,
  CreateReferenceInput,
  ManagerExperienceEntry,
  ManagerMatching,
  ManagerPmsTest,
  ManagerProgress,
  ManagerReference,
  CapabilityBenchmark,
  OwnerManagerCard,
  SaveMatchingInput,
  StripeIdentityStatus,
  SubmitPmsTestInput,
  VettingStatus,
} from "@/lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function stringList(value: unknown) {
  return Array.isArray(value)
    ? value.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0,
      )
    : [];
}

const PMS_ANSWER_KEY: Record<string, string> = {
  walk_in: "create_reservation",
  folio_split: "split_charges",
  ota_block: "block_and_sync",
  night_audit: "run_end_of_day",
};

export async function createManagerReference(
  input: CreateReferenceInput,
): Promise<
  ActionResult<ManagerReference> & { emailNotice?: string }
> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const managerEmail = session.email;
  const ownerEmail = input.owner_email.trim().toLowerCase();
  const ownerName = input.owner_name.trim();
  const ownerPhone = input.owner_phone.trim();
  const motelName = input.motel_name.trim();
  const motelAbn = digitsOnly(input.motel_abn ?? "");

  if (!ownerName || !motelName) {
    return { ok: false, error: "Owner name and motel name are required." };
  }

  if (!ownerEmail || !EMAIL_RE.test(ownerEmail)) {
    return { ok: false, error: "Enter a valid owner email." };
  }

  if (ownerPhone.replace(/\D/g, "").length < 8) {
    return { ok: false, error: "Enter the owner's mobile number." };
  }

  if (!isValidAbn(motelAbn)) {
    return { ok: false, error: "Enter a valid 11-digit ABN." };
  }

  try {
    const profile = await session.supabase
      .from("manager_profiles")
      .select("full_name, experience_entries")
      .eq("email", managerEmail)
      .maybeSingle();

    let displayName = "";
    let firstRole = false;
    if (profile.data) {
      displayName = profile.data.full_name;
      firstRole = isFirstManagerRole(
        (profile.data.experience_entries as ManagerExperienceEntry[]) ?? [],
      );
    } else {
      const specialist = await session.supabase
        .from("specialist_profiles")
        .select("business_name")
        .eq("email", managerEmail)
        .maybeSingle();
      if (specialist.error || !specialist.data?.business_name) {
        return {
          ok: false,
          error:
            "Save your practice, or finish your manager profile, before requesting a reference.",
        };
      }
      displayName = specialist.data.business_name;
    }
    const abr = await lookupAustralianBusiness(motelAbn);
    const abrEntityMatched = Boolean(
      abr.ok &&
        abr.source === "abr" &&
        abr.results.some((match) => digitsOnly(match.abn) === motelAbn),
    );
    const managerFirstName =
      displayName.trim().split(/\s+/)[0] || "A member";

    const { data, error } = await session.supabase
      .from("manager_references")
      .insert({
        manager_email: managerEmail,
        owner_name: ownerName,
        owner_email: ownerEmail,
        owner_phone: ownerPhone,
        motel_name: motelName,
        motel_abn: motelAbn,
        reference_track: firstRole
          ? "first_role_stepping_up"
          : "experienced_owner",
        abr_entity_matched: abrEntityMatched,
        status: "pending",
      })
      .select(
        "id, manager_email, owner_name, owner_email, motel_name, token, status, created_at, updated_at",
      )
      .single();

    if (error || !data) {
      console.error("Reference create failed:", error?.message);
      return {
        ok: false,
        error: /reference_track|schema cache/i.test(error?.message ?? "")
          ? "Could not save the reference track. Run 009_reference_track_and_vouch_score.sql in Supabase."
          : "Could not save reference. Run migration 006 in Supabase.",
      };
    }

    const url = `${await siteOrigin()}/vouch/${data.token}`;
    const emailed = await sendVouchEmail({
      to: ownerEmail,
      managerFirstName,
      motelName,
      url,
    });

    return {
      ok: true,
      data: data as ManagerReference,
      emailNotice: emailed.ok
        ? emailed.devMode
          ? undefined
          : "The private reference link has been emailed."
        : emailed.error,
    };
  } catch (error) {
    console.error("Reference create failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function listManagerReferences(
  _emailInput?: string,
): Promise<ActionResult<ManagerReference[]>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const email = session.email;

  try {
    const { data, error } = await session.supabase
      .from("manager_references")
      .select(
        "id, manager_email, owner_name, owner_email, motel_name, token, status, created_at, updated_at",
      )
      .eq("manager_email", email)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Reference list failed:", error.message);
      return { ok: false, error: "Could not load references." };
    }

    return { ok: true, data: (data as ManagerReference[]) ?? [] };
  } catch (error) {
    console.error("Reference list failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function submitPmsTest(
  input: SubmitPmsTestInput,
): Promise<ActionResult<ManagerPmsTest>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const email = session.email;
  const system = input.system.trim();

  if (!system) {
    return { ok: false, error: "Choose a booking system to check." };
  }

  let correct = 0;
  for (const [question, answer] of Object.entries(PMS_ANSWER_KEY)) {
    if (input.answers[question] === answer) correct += 1;
  }

  const score = Math.round((correct / Object.keys(PMS_ANSWER_KEY).length) * 100);
  const status = score >= 75 ? "passed" : "failed";

  try {
    const { data, error } = await session.supabase
      .from("manager_pms_tests")
      .insert({
        manager_email: email,
        system,
        score,
        status,
        answers: input.answers,
        completed_at: new Date().toISOString(),
      })
      .select(
        "id, manager_email, system, score, status, answers, created_at, completed_at",
      )
      .single();

    if (error) {
      console.error("PMS test save failed:", error.message);
      return {
        ok: false,
        error: "Could not save the booking software check.",
      };
    }

    return { ok: true, data: data as ManagerPmsTest };
  } catch (error) {
    console.error("PMS test save failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function listPmsTests(
  _emailInput?: string,
): Promise<ActionResult<ManagerPmsTest[]>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const email = session.email;

  try {
    const { data, error } = await session.supabase
      .from("manager_pms_tests")
      .select(
        "id, manager_email, system, score, status, answers, created_at, completed_at",
      )
      .eq("manager_email", email)
      .order("completed_at", { ascending: false });

    if (error) {
      console.error("PMS test list failed:", error.message);
      return { ok: false, error: "Could not load your booking software checks." };
    }

    return { ok: true, data: (data as ManagerPmsTest[]) ?? [] };
  } catch (error) {
    console.error("PMS test list failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function saveMatchingPreferences(
  input: SaveMatchingInput,
): Promise<ActionResult<ManagerMatching>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const email = session.email;
  const locations = input.preferred_locations
    .map((item) => item.trim())
    .filter(Boolean);

  if (!["ready", "paused", "matched"].includes(input.status)) {
    return { ok: false, error: "Invalid matching status." };
  }

  try {
    const { data, error } = await session.supabase
      .from("manager_matching")
      .upsert(
        {
          manager_email: email,
          status: input.status,
          preferred_locations: locations,
          notes: input.notes?.trim() || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "manager_email" },
      )
      .select(
        "id, manager_email, status, preferred_locations, notes, updated_at, created_at",
      )
      .single();

    if (error) {
      console.error("Matching save failed:", error.message);
      return {
        ok: false,
        error: "Could not save matching preferences. Run migration 004.",
      };
    }

    if (input.abn_work_ready || input.residence_need) {
      const bedrooms = input.residence_need
        ? bedroomsForNeed(input.residence_need)
        : 1;
      const practical = await session.supabase
        .from("manager_profiles")
        .update({
          abn_work_ready: input.abn_work_ready ?? "yes_have_abn",
          min_bedrooms_needed: bedrooms,
          live_in_required: true,
          comfortable_hands_on_cleaning:
            input.comfortable_hands_on_cleaning !== false,
          comfortable_cooking_fb: Boolean(input.comfortable_cooking_fb),
          updated_at: new Date().toISOString(),
        })
        .eq("email", email);
      if (
        practical.error &&
        /abn_work_ready|min_bedrooms_needed|channel_managers_known|schema cache/i.test(
          practical.error.message,
        )
      ) {
        return {
          ok: false,
          error:
            "Locations saved. Run migration 016_motel_recruitment_specs.sql in Supabase, then save the practical preferences again.",
        };
      }
      if (practical.error) {
        console.error("Practical preferences save failed:", practical.error.message);
        return { ok: false, error: "Could not save the practical preferences." };
      }

      const reach = await session.supabase
        .from("manager_profiles")
        .update({
          open_australia_wide: input.open_australia_wide === true,
          preferred_states: (input.preferred_states ?? []).filter((state) =>
            ["QLD", "NSW", "VIC", "SA", "WA", "TAS", "NT", "ACT"].includes(
              state,
            ),
          ),
          updated_at: new Date().toISOString(),
        })
        .eq("email", email);
      if (
        reach.error &&
        /open_australia_wide|preferred_states|schema cache/i.test(
          reach.error.message,
        )
      ) {
        return {
          ok: false,
          error:
            "Locations saved. Run migration 017_real_world_matching_fixes.sql in Supabase, then save your states again.",
        };
      }
      if (reach.error) {
        console.error("State preferences save failed:", reach.error.message);
        return { ok: false, error: "Could not save the states you will work in." };
      }
    }

    return { ok: true, data: data as ManagerMatching };
  } catch (error) {
    console.error("Matching save failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function saveManagerSkills(input: {
  pmsSystems: string[];
  channels: string[];
  computer: string[];
  marketing: string[];
}): Promise<ActionResult<{ saved: true }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const unique = (values: string[]) => [
    ...new Set(values.map((item) => item.trim()).filter(Boolean)),
  ];

  const saved = await session.supabase
    .from("manager_profiles")
    .update({
      pms_systems: unique(input.pmsSystems),
      channel_managers_known: unique(input.channels),
      computer_skills: unique(input.computer),
      marketing_skills: unique(input.marketing),
      updated_at: new Date().toISOString(),
    })
    .eq("email", session.email);

  if (saved.error && /computer_skills|marketing_skills/i.test(saved.error.message)) {
    const fallback = await session.supabase
      .from("manager_profiles")
      .update({
        pms_systems: unique(input.pmsSystems),
        channel_managers_known: unique(input.channels),
        updated_at: new Date().toISOString(),
      })
      .eq("email", session.email);
    if (fallback.error) {
      return { ok: false, error: "Could not save your skills." };
    }
    return {
      ok: false,
      error:
        "Property management system and channel manager saved. Run migration 019_concierge_role_approval.sql in Supabase, then save computer and marketing skills again.",
    };
  }

  if (saved.error) {
    console.error("Skills save failed:", saved.error.message);
    return { ok: false, error: "Could not save your skills." };
  }

  return { ok: true, data: { saved: true } };
}

export async function setManagerWorkStatus(
  status: "ready" | "paused",
): Promise<ActionResult<{ status: "ready" | "paused" | "matched" }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  if (status !== "ready" && status !== "paused") {
    return { ok: false, error: "Choose Pause my Account or I'm Looking for Work." };
  }

  if (status === "ready") {
    const progress = await getManagerProgress();
    const canLook =
      progress.ok &&
      progress.data.confirmedReferences > 0 &&
      (progress.data.pmsTestsPassed > 0 ||
        progress.data.capabilityTestsCompleted > 0);
    if (!canLook) {
      return {
        ok: false,
        error:
          "Get one confirmed reference and complete the Motel Capability test before owners can find you.",
      };
    }
  }

  const existing = await session.supabase
    .from("manager_matching")
    .select("preferred_locations, notes, status")
    .eq("manager_email", session.email)
    .maybeSingle();

  if (existing.error) {
    console.error("Work status load failed:", existing.error.message);
    return { ok: false, error: "Could not save your status. Run migration 004." };
  }

  const nextStatus =
    status === "ready" && existing.data?.status === "matched" ? "matched" : status;

  const saved = await session.supabase
    .from("manager_matching")
    .upsert(
      {
        manager_email: session.email,
        status: nextStatus,
        preferred_locations: existing.data?.preferred_locations ?? [],
        notes: existing.data?.notes ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "manager_email" },
    );

  if (saved.error) {
    console.error("Work status save failed:", saved.error.message);
    return { ok: false, error: "Could not save your status. Run migration 004." };
  }

  revalidatePath("/motel-manager/profile");
  revalidatePath("/motel-manager/matching");
  revalidatePath("/motel-manager/hub");
  return { ok: true, data: { status: nextStatus } };
}

export async function getMatchingPreferences(
  _emailInput?: string,
): Promise<ActionResult<ManagerMatching | null>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const email = session.email;

  try {
    const { data, error } = await session.supabase
      .from("manager_matching")
      .select(
        "id, manager_email, status, preferred_locations, notes, updated_at, created_at",
      )
      .eq("manager_email", email)
      .maybeSingle();

    if (error) {
      console.error("Matching fetch failed:", error.message);
      return { ok: false, error: "Could not load matching preferences." };
    }

    return { ok: true, data: (data as ManagerMatching) ?? null };
  } catch (error) {
    console.error("Matching fetch failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function getManagerProgress(
  _emailInput?: string,
): Promise<ActionResult<ManagerProgress>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  const email = session.email;

  try {
    const supabase = session.supabase;

    const [profile, references, tests, matching] = await Promise.all([
      supabase
        .from("manager_profiles")
        .select(
          "id, experience_entries, crisis_video_path, payg_doc_path, acic_police_doc_path, stripe_identity_status",
        )
        .eq("email", email)
        .maybeSingle(),
      supabase
        .from("manager_references")
        .select("id, status")
        .eq("manager_email", email),
      supabase
        .from("manager_pms_tests")
        .select("id, status")
        .eq("manager_email", email),
      supabase
        .from("manager_matching")
        .select("status")
        .eq("manager_email", email)
        .maybeSingle(),
    ]);

    const refs = references.data ?? [];
    const pms = tests.data ?? [];
    const confirmedReferences = refs.filter(
      (item) => item.status === "confirmed",
    ).length;
    const pmsTestsPassed = pms.filter(
      (item) => item.status === "passed",
    ).length;
    let capabilityTestsCompleted = 0;
    if (profile.data?.id) {
      const attempts = await supabase
        .from("capability_attempts")
        .select("test_id")
        .eq("manager_id", profile.data.id)
        .eq("status", "completed");
      if (!attempts.error) {
        capabilityTestsCompleted = attempts.data?.length ?? 0;
      }
    }
    const profileComplete = Boolean(profile.data);
    let pendingUnmaskRequests = 0;
    let interviewResponseCount = 0;
    let interviewCompleted = false;
    if (profile.data?.id) {
      const [pending, directory] = await Promise.all([
        supabase
          .from("unmask_requests")
          .select("id", { count: "exact", head: true })
          .eq("manager_id", profile.data.id)
          .eq("status", "pending"),
        supabase
          .from("owner_manager_directory")
          .select("interview_response_count, interview_completed")
          .eq("id", profile.data.id)
          .maybeSingle(),
      ]);
      pendingUnmaskRequests = pending.count ?? 0;
      if (directory.error) {
        console.error("Interview summary failed:", directory.error.message);
      } else {
        interviewResponseCount = directory.data?.interview_response_count ?? 0;
        interviewCompleted = Boolean(directory.data?.interview_completed);
      }
    }
    const { data: sqlStatus, error: statusError } = await supabase.rpc(
      "manager_vetting_status",
      { manager_email: email },
    );
    if (statusError) {
      console.error("Vetting status failed:", statusError.message);
    }
    const vettingStatus: VettingStatus =
      sqlStatus === "vetted" ? "vetted" : "unvetted";

    return {
      ok: true,
      data: {
        profileComplete,
        referencesCount: refs.length,
        confirmedReferences,
        pmsTestsPassed,
        capabilityTestsCompleted,
        matchingStatus: matching.data?.status ?? null,
        vettingStatus,
        firstRole: isFirstManagerRole(
          (profile.data?.experience_entries as ManagerExperienceEntry[]) ?? [],
        ),
        crisisVideoComplete: Boolean(profile.data?.crisis_video_path),
        paygUploaded: Boolean(profile.data?.payg_doc_path),
        acicUploaded: Boolean(profile.data?.acic_police_doc_path),
        stripeIdentityStatus:
          (profile.data?.stripe_identity_status as StripeIdentityStatus) ??
          "unverified",
        pendingUnmaskRequests,
        interviewResponseCount,
        interviewCompleted,
      },
    };
  } catch (error) {
    console.error("Progress fetch failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}

export async function listManagersForOwners(): Promise<
  ActionResult<OwnerManagerCard[]>
> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  try {
    const supabase = session.supabase;

    const profileQuery = await supabase
      .from("owner_manager_directory")
      .select(
        "id, email, full_name, location, visibility, seeking_permanent, seeking_couple, seeking_relief, experience_entries, pms_systems, updated_at, vetting_status, first_role, interview_response_count, interview_completed, multi_division_passed, payg_verified, acic_police_verified, vevo_verified, insurance_bondable, crisis_video_complete",
      )
      .order("updated_at", { ascending: false });

    const ownerProfile = await supabase
      .from("owner_profiles")
      .select("id")
      .eq("user_id", session.userId)
      .maybeSingle();

    const [references, tests, matching, unmask] = await Promise.all([
      supabase.from("manager_references").select("manager_email, status"),
      supabase
        .from("manager_pms_tests")
        .select("manager_email, status, score"),
      supabase.from("manager_matching").select("manager_email, status"),
      ownerProfile.data
        ? supabase
            .from("unmask_requests")
            .select("manager_id, status, created_at")
            .eq("owner_id", ownerProfile.data.id)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (profileQuery.error) {
      console.error("Owner manager list failed:", profileQuery.error.message);
      return { ok: false, error: "Could not load managers." };
    }

    const profiles = profileQuery;

    const pms = tests.data ?? [];
    const matches = matching.data ?? [];
    let refs = references.data ?? [];
    const emailById = new Map<string, string>();
    const phoneById = new Map<string, string>();
    const photoById = new Map<string, string | null>();
    const badgeById = new Map<string, boolean>();
    const benchmarksById = new Map<string, CapabilityBenchmark[]>();
    const reachById = new Map<
      string,
      { channels: string[]; states: string[]; wide: boolean }
    >();
    const placesByEmail = new Map<string, string[]>();
    try {
      const admin = createSupabaseAdminClient();
      const ids = (profiles.data ?? []).map((row) => row.id);
      if (ids.length > 0) {
        const [identity, referenceRows, extras, reach] = await Promise.all([
          admin.from("manager_profiles").select("id, email, phone").in("id", ids),
          admin.from("manager_references").select("manager_email, status"),
          admin
            .from("manager_profiles")
            .select("id, avatar_path, guestpoint_badge")
            .in("id", ids),
          admin
            .from("manager_profiles")
            .select("id, channel_managers_known, open_australia_wide, preferred_states")
            .in("id", ids),
        ]);
        for (const row of identity.data ?? []) {
          if (row.email) emailById.set(row.id, row.email);
          if (row.phone) phoneById.set(row.id, row.phone);
        }
        if (referenceRows.data) refs = referenceRows.data;
        if (!reach.error) {
          for (const row of reach.data ?? []) {
            reachById.set(row.id, {
              channels: stringList(row.channel_managers_known),
              states: stringList(row.preferred_states),
              wide: Boolean(row.open_australia_wide),
            });
          }
        }
        const placeEmails = [...emailById.values()];
        if (placeEmails.length > 0) {
          const placeRows = await admin
            .from("manager_matching")
            .select("manager_email, preferred_locations")
            .in("manager_email", placeEmails);
          if (!placeRows.error) {
            for (const row of placeRows.data ?? []) {
              if (!row.manager_email) continue;
              placesByEmail.set(
                row.manager_email.toLowerCase(),
                stringList(row.preferred_locations),
              );
            }
          }
        }
        const benchmarks = await loadCapabilityBenchmarks(admin, ids);
        for (const [id, rows] of benchmarks) benchmarksById.set(id, rows);
        if (!extras.error) {
          const visible = new Set(
            (profiles.data ?? [])
              .filter((row) => Boolean(row.email))
              .map((row) => row.id),
          );
          await Promise.all(
            (extras.data ?? []).map(async (row) => {
              badgeById.set(row.id, Boolean(row.guestpoint_badge));
              if (!visible.has(row.id) || !row.avatar_path) return;
              const signed = await admin.storage
                .from("profile-photos")
                .createSignedUrl(row.avatar_path, 60 * 60);
              photoById.set(row.id, signed.data?.signedUrl ?? null);
            }),
          );
        }
      }
    } catch (error) {
      console.error("Owner reference counts failed:", error);
    }

    const sameEmail = (
      left: string | null | undefined,
      right: string | null | undefined,
    ) =>
      Boolean(left && right && left.toLowerCase() === right.toLowerCase());
    const unmaskStatus = new Map<string, OwnerManagerCard["unmaskStatus"]>();
    for (const request of unmask.data ?? []) {
      if (!unmaskStatus.has(request.manager_id)) {
        unmaskStatus.set(
          request.manager_id,
          request.status as OwnerManagerCard["unmaskStatus"],
        );
      }
    }

    const cards: OwnerManagerCard[] = (profiles.data ?? []).map((profile) => {
      const managerEmail = emailById.get(profile.id) ?? profile.email;
      const confirmedReferences = refs.filter(
        (item) =>
          sameEmail(item.manager_email, managerEmail) &&
          item.status === "confirmed",
      ).length;
      const managerTests = pms.filter((item) =>
        sameEmail(item.manager_email, managerEmail),
      );
      const passedTests = managerTests.filter((item) => item.status === "passed");
      const bestPmsScore =
        managerTests.length > 0
          ? Math.max(...managerTests.map((item) => item.score ?? 0))
          : null;
      const match = matches.find((item) =>
        sameEmail(item.manager_email, managerEmail),
      );
      const vettingStatus: VettingStatus =
        profile.vetting_status === "vetted" ? "vetted" : "unvetted";

      return {
        id: profile.id,
        email: profile.email,
        phone: profile.email ? (phoneById.get(profile.id) ?? null) : null,
        contactUnlocked: Boolean(profile.email),
        unmaskStatus: unmaskStatus.get(profile.id) ?? null,
        firstRole: Boolean(profile.first_role),
        full_name: profile.full_name,
        location: profile.location,
        visibility: profile.visibility,
        seeking_permanent: profile.seeking_permanent,
        seeking_couple: profile.seeking_couple,
        seeking_relief: profile.seeking_relief,
        experience_entries:
          (profile.experience_entries as ManagerExperienceEntry[]) ?? [],
        pms_systems: profile.pms_systems ?? [],
        channelManagers: reachById.get(profile.id)?.channels ?? [],
        preferredStates: reachById.get(profile.id)?.states ?? [],
        preferredPlaces: managerEmail
          ? (placesByEmail.get(managerEmail.toLowerCase()) ?? [])
          : [],
        openAustraliaWide: reachById.get(profile.id)?.wide ?? false,
        confirmedReferences,
        pmsTestsPassed: passedTests.length,
        bestPmsScore,
        benchmarks: benchmarksById.get(profile.id) ?? [],
        vettingStatus,
        matchingStatus: match?.status ?? null,
        interviewResponseCount: profile.interview_response_count ?? 0,
        interviewCompleted: Boolean(profile.interview_completed),
        multiDivisionPassed: Boolean(profile.multi_division_passed),
        paygVerified: Boolean(profile.payg_verified),
        acicVerified: Boolean(profile.acic_police_verified),
        vevoVerified: Boolean(profile.vevo_verified),
        insuranceBondable: Boolean(profile.insurance_bondable),
        crisisVideoComplete: Boolean(profile.crisis_video_complete),
        avatarUrl: photoById.get(profile.id) ?? null,
        guestpointBadge: badgeById.get(profile.id) ?? false,
      };
    });

    return { ok: true, data: cards };
  } catch (error) {
    console.error("Owner manager list failed:", error);
    return { ok: false, error: "Supabase is not configured." };
  }
}
