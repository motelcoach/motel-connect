"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { makeShareSlug } from "@/lib/share-slug";
import { isValidAbn, digitsOnly } from "@/lib/abr";
import { ACQUISITION_COOKIE, isAcquisitionCode } from "@/lib/auth/acquisition";
import { requireSession } from "@/lib/auth/session";
import {
  formatExperienceDuration,
  totalCalendarYears,
} from "@/lib/experience-years";
import type {
  BlockedEmployerInput,
  ManagerExperienceEntry,
  ManagerExperienceRole,
  ManagerProfile,
  ManagerProfileResult,
  SaveManagerProfileInput,
  ActionResult,
} from "@/lib/types";

async function ensureShareSlug(
  supabase: SupabaseClient,
  profile: ManagerProfile,
): Promise<ManagerProfile> {
  if (profile.share_slug) return profile;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = makeShareSlug(profile.full_name || "manager");
    const saved = await supabase
      .from("manager_profiles")
      .update({ share_slug: slug })
      .eq("id", profile.id)
      .is("share_slug", null)
      .select("share_slug")
      .maybeSingle();

    if (saved.error) {
      if (/duplicate|unique/i.test(saved.error.message)) continue;
      return profile;
    }

    if (typeof saved.data?.share_slug === "string" && saved.data.share_slug) {
      return { ...profile, share_slug: saved.data.share_slug };
    }

    const current = await supabase
      .from("manager_profiles")
      .select("share_slug")
      .eq("id", profile.id)
      .maybeSingle();
    if (current.error) return profile;
    if (typeof current.data?.share_slug === "string" && current.data.share_slug) {
      return { ...profile, share_slug: current.data.share_slug };
    }
  }

  return profile;
}

const EXPERIENCE_ROLES: ManagerExperienceRole[] = [
  "Manager",
  "Relief Manager",
  "Assistant Manager",
  "Receptionist",
];

function ownedPhotoPath(userId: string, path: string) {
  const clean = path.trim().replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\\")) return null;
  if (!clean.startsWith(`${userId}/`)) return null;
  if (!/\.(jpe?g|png|webp)$/i.test(clean)) return null;
  return clean;
}

function normalizeSystems(systems: string[]): string[] {
  return systems
    .map((system) => system.trim())
    .filter(Boolean)
    .filter((system, index, list) => list.indexOf(system) === index);
}

function wholeNumber(value: number) {
  return Number.isInteger(value) ? value : Number.NaN;
}

function normalizeExperienceEntries(
  entries: ManagerExperienceEntry[],
): ManagerExperienceEntry[] | { error: string } {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { error: "Add at least one motel work experience." };
  }

  const cleaned: ManagerExperienceEntry[] = [];

  for (const entry of entries) {
    const motelName = entry.motel_name?.trim() ?? "";
    const rooms = Number(entry.rooms);
    const role = entry.role;
    const hasParts =
      entry.duration_years != null || entry.duration_months != null;
    const years = wholeNumber(Number(entry.duration_years ?? 0));
    const months = wholeNumber(Number(entry.duration_months ?? 0));

    if (!motelName) {
      return { error: "Each experience needs a motel name." };
    }

    if (!Number.isFinite(rooms) || rooms <= 0) {
      return { error: "Each experience needs a valid number of rooms." };
    }

    if (!EXPERIENCE_ROLES.includes(role)) {
      return { error: "Each experience needs a valid role." };
    }

    if (hasParts) {
      if (
        !Number.isFinite(years) ||
        !Number.isFinite(months) ||
        years < 0 ||
        years > 60 ||
        months < 0 ||
        months > 11 ||
        years + months <= 0
      ) {
        return {
          error: "Each property needs years and months of experience.",
        };
      }
    } else if (!entry.duration?.trim()) {
      return { error: "Each experience needs a duration." };
    }

    cleaned.push({
      motel_name: motelName,
      duration: hasParts
        ? formatExperienceDuration(years, months)
        : entry.duration.trim(),
      duration_years: hasParts ? years : undefined,
      duration_months: hasParts ? months : undefined,
      rooms: Math.floor(rooms),
      food_and_beverage: Boolean(entry.food_and_beverage),
      role,
    });
  }

  return cleaned;
}

function normalizeAllocation(input: SaveManagerProfileInput):
  | null
  | { error: string }
  | {
      exp_reservations_pct: number;
      exp_housekeeping_pct: number;
      exp_maintenance_pct: number;
      exp_fb_pct: number;
      multi_division_passed: boolean;
    } {
  if (
    input.exp_reservations_pct === undefined &&
    input.exp_housekeeping_pct === undefined &&
    input.exp_maintenance_pct === undefined &&
    input.exp_fb_pct === undefined
  ) {
    return null;
  }

  const shares = [
    input.exp_reservations_pct,
    input.exp_housekeeping_pct,
    input.exp_maintenance_pct,
    input.exp_fb_pct,
  ].map((value) => Number(value));

  if (
    shares.some(
      (value) => !Number.isInteger(value) || value < 0 || value > 100,
    ) ||
    shares.reduce((sum, value) => sum + value, 0) !== 100
  ) {
    return {
      error: "Split your experience across the four divisions so it totals 100%.",
    };
  }

  const [reservations, housekeeping, maintenance, fb] = shares as [
    number,
    number,
    number,
    number,
  ];

  return {
    exp_reservations_pct: reservations,
    exp_housekeeping_pct: housekeeping,
    exp_maintenance_pct: maintenance,
    exp_fb_pct: fb,
    multi_division_passed: Math.max(reservations, housekeeping, maintenance, fb) <= 75,
  };
}

function normalizeBlockedEmployers(
  entries: BlockedEmployerInput[] | undefined,
): BlockedEmployerInput[] | { error: string } {
  const cleaned: BlockedEmployerInput[] = [];

  for (const entry of entries ?? []) {
    const abn = digitsOnly(entry.abn ?? "");
    if (!isValidAbn(abn)) {
      return { error: "Each blocked employer needs a valid 11-digit ABN." };
    }
    if (cleaned.some((item) => item.abn === abn)) continue;
    cleaned.push({
      abn,
      motel_name: entry.motel_name?.trim() || "Blocked employer",
    });
  }

  return cleaned;
}

export async function saveManagerProfile(
  input: SaveManagerProfileInput,
): Promise<ManagerProfileResult> {
  const session = await requireSession();
  if (!session) {
    return { ok: false, error: "Sign in to continue." };
  }

  const email = session.email;
  const fullName = input.full_name.trim();
  const location = input.location.trim();
  const phone = input.phone?.trim() || null;
  const partnerName = input.seeking_couple
    ? input.partner_name?.trim() || null
    : null;
  const pmsSystems = normalizeSystems(input.pms_systems);
  const experienceEntries = normalizeExperienceEntries(input.experience_entries);
  const allocation = normalizeAllocation(input);
  const blockedEmployers =
    input.visibility === "private"
      ? normalizeBlockedEmployers(input.blocked_employers)
      : [];

  if (!fullName) {
    return { ok: false, error: "Please enter your full name." };
  }

  if (!location) {
    return { ok: false, error: "Please enter your location." };
  }

  if (input.visibility !== "public" && input.visibility !== "private") {
    return { ok: false, error: "Please choose a profile visibility." };
  }

  if (
    !input.seeking_permanent &&
    !input.seeking_couple &&
    !input.seeking_relief
  ) {
    return {
      ok: false,
      error: "Select at least one role type you are open to.",
    };
  }

  if ("error" in experienceEntries) {
    return { ok: false, error: experienceEntries.error };
  }

  if (allocation && "error" in allocation) {
    return { ok: false, error: allocation.error };
  }

  if ("error" in blockedEmployers) {
    return { ok: false, error: blockedEmployers.error };
  }

  if (pmsSystems.length === 0) {
    return {
      ok: false,
      error: "Select at least one booking system you know.",
    };
  }

  const largestRooms = Math.max(
    ...experienceEntries.map((entry) => entry.rooms),
  );

  const cookieStore = await cookies();
  const cookieCode = cookieStore.get(ACQUISITION_COOKIE)?.value;
  let acquisitionCode =
    cookieCode && isAcquisitionCode(cookieCode) ? cookieCode : null;
  if (!acquisitionCode) {
    const signup = await session.supabase
      .from("signups")
      .select("acquisition_code")
      .eq("email", email)
      .eq("role", "manager")
      .maybeSingle();
    const stored = signup.data?.acquisition_code;
    if (typeof stored === "string" && isAcquisitionCode(stored)) {
      acquisitionCode = stored;
    }
  }

  const payload = {
    email,
    user_id: session.userId,
    full_name: fullName,
    phone,
    location,
    visibility: input.visibility,
    seeking_permanent: input.seeking_permanent,
    seeking_couple: input.seeking_couple,
    seeking_relief: input.seeking_relief,
    partner_name: partnerName,
    live_in_required: Boolean(input.live_in_required),
    has_pets: Boolean(input.has_pets),
    has_children: Boolean(input.has_children),
    years_experience: totalCalendarYears(experienceEntries),
    rooms_managed: largestRooms,
    experience_entries: experienceEntries,
    ...(allocation
      ? {
          exp_reservations_pct: allocation.exp_reservations_pct,
          exp_housekeeping_pct: allocation.exp_housekeeping_pct,
          exp_maintenance_pct: allocation.exp_maintenance_pct,
          exp_fb_pct: allocation.exp_fb_pct,
          multi_division_passed: allocation.multi_division_passed,
        }
      : {}),
    pms_systems: pmsSystems,
    abn_work_ready: input.abn_work_ready ?? "yes_have_abn",
    min_bedrooms_needed: [0, 1, 2, 3].includes(input.min_bedrooms_needed ?? 1)
      ? input.min_bedrooms_needed ?? 1
      : 1,
    comfortable_hands_on_cleaning: input.comfortable_hands_on_cleaning !== false,
    comfortable_cooking_fb: Boolean(input.comfortable_cooking_fb),
    updated_at: new Date().toISOString(),
    ...(acquisitionCode ? { acquisition_code: acquisitionCode } : {}),
  };
  const avatarPath = input.avatar_path
    ? ownedPhotoPath(session.userId, input.avatar_path)
    : null;
  if (avatarPath) {
    Object.assign(payload, { avatar_path: avatarPath });
  }

  try {
    const { data, error } = await session.supabase
      .from("manager_profiles")
      .upsert(payload, { onConflict: "email" })
      .select(
        "id, email, full_name, phone, location, visibility, seeking_permanent, seeking_couple, seeking_relief, years_experience, rooms_managed, experience_entries, pms_systems, created_at, updated_at",
      )
      .single();

    if (error) {
      console.error("Manager profile save failed:", error.message);
      return {
        ok: false,
        error: /abn_work_ready|min_bedrooms_needed|channel_managers_known|comfortable_/i.test(
          error.message,
        )
          ? "Run migration 016_motel_recruitment_specs.sql in Supabase, then save again."
          : /column|schema cache/i.test(error.message)
            ? "Could not save the new profile fields. Run 007_hardened_trust_and_vouch_loop.sql in Supabase, then try again."
            : "Could not save your profile. Run migration 003 in Supabase if you haven't yet.",
      };
    }

    if (input.visibility === "private") {
      const managerId = (data as { id?: string }).id;
      if (!managerId) {
        return { ok: false, error: "Profile saved, but the ABN shield could not be linked." };
      }

      const removed = await session.supabase
        .from("manager_blocklists")
        .delete()
        .eq("manager_id", managerId);

      if (removed.error) {
        console.error("Blocklist clear failed:", removed.error.message);
        return {
          ok: false,
          error:
            "Profile saved, but the ABN shield needs migration 007_hardened_trust_and_vouch_loop.sql.",
        };
      }

      if (blockedEmployers.length > 0) {
        const inserted = await session.supabase.from("manager_blocklists").insert(
          blockedEmployers.map((employer) => ({
            manager_id: managerId,
            blocked_abn: employer.abn,
            blocked_motel_name: employer.motel_name,
          })),
        );

        if (inserted.error) {
          console.error("Blocklist save failed:", inserted.error.message);
          return {
            ok: false,
            error: "Profile saved, but the blocked employers could not be stored.",
          };
        }
      }
    }

    return {
      ok: true,
      profile: {
        ...(data as ManagerProfile),
        experience_entries:
          (data.experience_entries as ManagerExperienceEntry[]) ?? [],
      },
    };
  } catch (error) {
    console.error("Manager profile save failed:", error);
    return {
      ok: false,
      error: "Supabase is not configured. Check your .env.local keys.",
    };
  }
}

export async function setManagerVisibility(
  visibility: "public" | "private",
): Promise<ActionResult<{ visibility: "public" | "private" }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };
  if (visibility !== "public" && visibility !== "private") {
    return { ok: false, error: "Choose Public or Private." };
  }

  const saved = await session.supabase
    .from("manager_profiles")
    .update({
      visibility,
      updated_at: new Date().toISOString(),
    })
    .eq("email", session.email)
    .select("id")
    .maybeSingle();

  if (saved.error || !saved.data?.id) {
    return { ok: false, error: "Could not update who can see your resume." };
  }

  revalidatePath("/motel-manager/profile");
  revalidatePath("/motel-manager/hub");
  revalidatePath(`/manager/${saved.data.id}`);
  return { ok: true, data: { visibility } };
}

export async function saveOnboardingProgress(input: {
  full_name: string;
  phone?: string;
  location: string;
  has_pets?: boolean;
  has_children?: boolean;
  avatar_path?: string;
  visibility?: "public" | "private";
  blocked_employers?: BlockedEmployerInput[];
  seeking_permanent?: boolean;
  seeking_couple?: boolean;
  seeking_relief?: boolean;
  partner_name?: string;
  min_bedrooms_needed?: number;
  abn_work_ready?: "yes_have_abn" | "happy_to_get_abn" | "payroll_only";
  comfortable_hands_on_cleaning?: boolean;
  comfortable_cooking_fb?: boolean;
  experience_entries?: ManagerExperienceEntry[];
  saveBlocklist?: boolean;
}): Promise<ActionResult<{ saved: true }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const fullName = input.full_name.trim();
  const location = input.location.trim();
  if (!fullName) return { ok: false, error: "Please enter your full name." };
  if (!location) return { ok: false, error: "Please enter your location." };

  const patch: Record<string, unknown> = {
    full_name: fullName,
    phone: input.phone?.trim() || null,
    location,
    has_pets: Boolean(input.has_pets),
    has_children: Boolean(input.has_children),
    updated_at: new Date().toISOString(),
  };

  if (input.visibility === "public" || input.visibility === "private") {
    patch.visibility = input.visibility;
  }

  if (input.seeking_permanent !== undefined) {
    if (!input.seeking_permanent && !input.seeking_couple && !input.seeking_relief) {
      return { ok: false, error: "Select at least one role type you are open to." };
    }
    patch.seeking_permanent = Boolean(input.seeking_permanent);
    patch.seeking_couple = Boolean(input.seeking_couple);
    patch.seeking_relief = Boolean(input.seeking_relief);
    patch.partner_name = input.seeking_couple
      ? input.partner_name?.trim() || null
      : null;
  }

  if (input.min_bedrooms_needed !== undefined) {
    const bedrooms = [1, 2, 3].includes(input.min_bedrooms_needed)
      ? input.min_bedrooms_needed
      : 1;
    patch.min_bedrooms_needed = bedrooms;
    patch.live_in_required = true;
  }

  if (input.abn_work_ready) patch.abn_work_ready = input.abn_work_ready;
  if (input.comfortable_hands_on_cleaning !== undefined) {
    patch.comfortable_hands_on_cleaning = input.comfortable_hands_on_cleaning;
  }
  if (input.comfortable_cooking_fb !== undefined) {
    patch.comfortable_cooking_fb = input.comfortable_cooking_fb;
  }

  if (input.experience_entries) {
    const experienceEntries = normalizeExperienceEntries(input.experience_entries);
    if ("error" in experienceEntries) {
      return { ok: false, error: experienceEntries.error };
    }
    patch.experience_entries = experienceEntries;
    patch.years_experience = totalCalendarYears(experienceEntries);
    patch.rooms_managed = Math.max(...experienceEntries.map((entry) => entry.rooms));
  }

  const avatarPath = input.avatar_path
    ? ownedPhotoPath(session.userId, input.avatar_path)
    : null;
  if (avatarPath) patch.avatar_path = avatarPath;

  const blocked =
    input.saveBlocklist && input.visibility === "private"
      ? normalizeBlockedEmployers(input.blocked_employers)
      : [];
  if ("error" in blocked) return { ok: false, error: blocked.error };

  try {
    const existing = await session.supabase
      .from("manager_profiles")
      .select("id")
      .eq("email", session.email)
      .maybeSingle();

    if (existing.error) {
      console.error("Onboarding profile read failed:", existing.error.message);
      return { ok: false, error: "Could not save this step." };
    }

    let saved = existing.data
      ? await session.supabase
          .from("manager_profiles")
          .update(patch)
          .eq("email", session.email)
          .select("id")
          .single()
      : await session.supabase
          .from("manager_profiles")
          .insert({
            email: session.email,
            user_id: session.userId,
            visibility: "public",
            share_slug: makeShareSlug(fullName),
            ...patch,
          })
          .select("id")
          .single();

    if (!existing.data && saved.error && /share_slug|schema cache/i.test(saved.error.message)) {
      saved = await session.supabase
        .from("manager_profiles")
        .insert({
          email: session.email,
          user_id: session.userId,
          visibility: "public",
          ...patch,
        })
        .select("id")
        .single();
    }

    if (saved.error || !saved.data) {
      console.error("Onboarding step save failed:", saved.error?.message);
      return {
        ok: false,
        error:
          saved.error &&
          /abn_work_ready|min_bedrooms_needed|comfortable_/i.test(saved.error.message)
            ? "Run migration 016_motel_recruitment_specs.sql in Supabase, then continue."
            : "Could not save this step.",
      };
    }

    if (input.saveBlocklist) {
      const managerId = saved.data.id as string;
      const removed = await session.supabase
        .from("manager_blocklists")
        .delete()
        .eq("manager_id", managerId);
      if (removed.error) {
        return {
          ok: false,
          error: "Saved your details, but the hidden motel list could not be updated.",
        };
      }
      if (blocked.length > 0) {
        const inserted = await session.supabase.from("manager_blocklists").insert(
          blocked.map((employer) => ({
            manager_id: managerId,
            blocked_abn: employer.abn,
            blocked_motel_name: employer.motel_name,
          })),
        );
        if (inserted.error) {
          return {
            ok: false,
            error: "Saved your details, but the hidden motel list could not be updated.",
          };
        }
      }
    }

    revalidatePath("/motel-manager/profile");
    return { ok: true, data: { saved: true } };
  } catch (error) {
    console.error("Onboarding step save failed:", error);
    return { ok: false, error: "Supabase is not configured. Check your .env.local keys." };
  }
}

export async function saveManagerAvatar(
  path: string,
): Promise<ActionResult<{ path: string }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const photo = ownedPhotoPath(session.userId, path);
  if (!photo) return { ok: false, error: "That photo could not be stored." };

  const current = await session.supabase
    .from("manager_profiles")
    .select("avatar_path")
    .eq("email", session.email)
    .maybeSingle();

  if (current.error && /avatar_path|schema cache/i.test(current.error.message)) {
    return {
      ok: false,
      error: "Run migration 014_profile_photo_and_guestpoint.sql in Supabase, then try again.",
    };
  }

  if (current.data) {
    const saved = await session.supabase
      .from("manager_profiles")
      .update({ avatar_path: photo, updated_at: new Date().toISOString() })
      .eq("email", session.email);

    if (saved.error) {
      console.error("Avatar save failed:", saved.error.message);
      return { ok: false, error: "The photo could not be saved on your profile." };
    }

    const previous = current.data.avatar_path as string | null;
    if (previous && previous !== photo) {
      await session.supabase.storage.from("profile-photos").remove([previous]);
    }
  }

  return { ok: true, data: { path: photo } };
}

export async function getBlockedEmployers(
  managerId: string,
): Promise<BlockedEmployerInput[]> {
  const session = await requireSession();
  if (!session || !managerId) return [];

  try {
    const { data, error } = await session.supabase
      .from("manager_blocklists")
      .select("blocked_abn, blocked_motel_name")
      .eq("manager_id", managerId);

    if (error || !data) {
      if (error) console.error("Blocklist fetch failed:", error.message);
      return [];
    }

    return data.flatMap((row) => {
      const abn = typeof row.blocked_abn === "string" ? row.blocked_abn : "";
      if (!abn) return [];
      return [
        {
          abn,
          motel_name:
            typeof row.blocked_motel_name === "string" && row.blocked_motel_name
              ? row.blocked_motel_name
              : "Blocked employer",
        },
      ];
    });
  } catch (error) {
    console.error("Blocklist fetch failed:", error);
    return [];
  }
}

export async function getManagerProfile(
  _emailInput?: string,
): Promise<ManagerProfileResult> {
  const session = await requireSession();
  if (!session) {
    return { ok: false, error: "Sign in to continue." };
  }

  const email = session.email;
  const supabase = session.supabase;

  try {
    const profileColumns =
      "id, email, full_name, phone, location, visibility, seeking_permanent, seeking_couple, seeking_relief, partner_name, live_in_required, has_pets, has_children, exp_reservations_pct, exp_housekeeping_pct, exp_maintenance_pct, exp_fb_pct, years_experience, rooms_managed, experience_entries, pms_systems, avatar_path, guestpoint_badge, abn_work_ready, min_bedrooms_needed, channel_managers_known, comfortable_hands_on_cleaning, comfortable_cooking_fb, open_australia_wide, preferred_states, computer_skills, marketing_skills, created_at, updated_at";
    let loaded = await session.supabase
      .from("manager_profiles")
      .select(`${profileColumns}, share_slug`)
      .eq("email", email)
      .maybeSingle();
    if (loaded.error && /share_slug/i.test(loaded.error.message)) {
      loaded = await session.supabase
        .from("manager_profiles")
        .select(profileColumns)
        .eq("email", email)
        .maybeSingle();
    }
    const { data, error } = loaded;

    async function ready(profile: ManagerProfile): Promise<ManagerProfileResult> {
      return {
        ok: true,
        profile: await ensureShareSlug(supabase, profile),
      };
    }

    if (error && /computer_skills|marketing_skills/i.test(error.message)) {
      const withoutSkills = await session.supabase
        .from("manager_profiles")
        .select(
          "id, email, full_name, phone, location, visibility, seeking_permanent, seeking_couple, seeking_relief, partner_name, live_in_required, has_pets, has_children, exp_reservations_pct, exp_housekeeping_pct, exp_maintenance_pct, exp_fb_pct, years_experience, rooms_managed, experience_entries, pms_systems, avatar_path, guestpoint_badge, abn_work_ready, min_bedrooms_needed, channel_managers_known, comfortable_hands_on_cleaning, comfortable_cooking_fb, open_australia_wide, preferred_states, created_at, updated_at",
        )
        .eq("email", email)
        .maybeSingle();
      if (!withoutSkills.error && withoutSkills.data) {
        return ready({
          ...(withoutSkills.data as ManagerProfile),
          experience_entries:
            (withoutSkills.data.experience_entries as ManagerExperienceEntry[]) ??
            [],
        });
      }
    }

    if (error && /open_australia_wide|preferred_states/i.test(error.message)) {
      const withoutReach = await session.supabase
        .from("manager_profiles")
        .select(
          "id, email, full_name, phone, location, visibility, seeking_permanent, seeking_couple, seeking_relief, partner_name, live_in_required, has_pets, has_children, exp_reservations_pct, exp_housekeeping_pct, exp_maintenance_pct, exp_fb_pct, years_experience, rooms_managed, experience_entries, pms_systems, avatar_path, guestpoint_badge, abn_work_ready, min_bedrooms_needed, channel_managers_known, comfortable_hands_on_cleaning, comfortable_cooking_fb, created_at, updated_at",
        )
        .eq("email", email)
        .maybeSingle();
      if (!withoutReach.error && withoutReach.data) {
        return ready({
          ...(withoutReach.data as ManagerProfile),
          experience_entries:
            (withoutReach.data.experience_entries as ManagerExperienceEntry[]) ??
            [],
        });
      }
    }

    if (error && /avatar_path|guestpoint_badge|abn_work_ready|min_bedrooms_needed|schema cache/i.test(error.message)) {
      const fallback = await session.supabase
        .from("manager_profiles")
        .select(
          "id, email, full_name, phone, location, visibility, seeking_permanent, seeking_couple, seeking_relief, years_experience, rooms_managed, experience_entries, pms_systems, created_at, updated_at",
        )
        .eq("email", email)
        .maybeSingle();
      if (fallback.error || !fallback.data) {
        return { ok: false, error: "Could not load your profile." };
      }
      return ready({
        ...(fallback.data as ManagerProfile),
        experience_entries:
          (fallback.data.experience_entries as ManagerExperienceEntry[]) ?? [],
      });
    }

    if (error) {
      console.error("Manager profile fetch failed:", error.message);
      return { ok: false, error: "Could not load your profile." };
    }

    if (!data) {
      return { ok: false, error: "No manager profile found for that email." };
    }

    return ready({
      ...(data as ManagerProfile),
      experience_entries:
        (data.experience_entries as ManagerExperienceEntry[]) ?? [],
    });
  } catch (error) {
    console.error("Manager profile fetch failed:", error);
    return {
      ok: false,
      error: "Supabase is not configured. Check your .env.local keys.",
    };
  }
}
