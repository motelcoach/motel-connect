import "server-only";

import { cache } from "react";
import { totalExperienceYears } from "@/lib/experience-years";
import { isFirstManagerRole } from "@/lib/first-role";
import {
  experienceYearsLabel,
  largestPropertyLabel,
  trustProofLabel,
} from "@/lib/profile-display";
import { PROFILE_ID_RE } from "@/lib/owner-access";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ManagerExperienceEntry } from "@/lib/types";

export type PublicManagerShare = {
  id: string;
  shareSlug: string;
  isPublic: boolean;
  fullName: string | null;
  location: string | null;
  roles: string[];
  systems: string[];
  computerSkills: string[];
  marketingSkills: string[];
  preferredRegions: string[];
  channelManagers: string[];
  yearsLabel: string;
  roomsLabel: string;
  trustLabel: string;
  experiences: {
    role: string;
    motelName: string;
    rooms: number;
    duration: string;
  }[];
  vetted: boolean;
  firstRole: boolean;
  guestpoint: boolean;
  avatarPath: string | null;
};

const PRIVATE_SHARE: Omit<PublicManagerShare, "id" | "shareSlug"> = {
  isPublic: false,
  fullName: null,
  location: null,
  roles: [],
  systems: [],
  computerSkills: [],
  marketingSkills: [],
  preferredRegions: [],
  channelManagers: [],
  yearsLabel: "",
  roomsLabel: "",
  trustLabel: "",
  experiences: [],
  vetted: false,
  firstRole: false,
  guestpoint: false,
  avatarPath: null,
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function shareDescription(card: PublicManagerShare) {
  if (!card.isPublic || !card.fullName) {
    return "Australian motel managers and owners, in one private network.";
  }
  const place = card.location ? ` in ${card.location}` : "";
  const roles =
    card.roles.length > 0 ? card.roles.join(", ").toLowerCase() : "motel";
  const badges = [
    card.vetted ? "Verified" : "New profile",
    card.firstRole ? "First role" : null,
    card.guestpoint ? "GuestPoint trained" : null,
  ].filter(Boolean);
  return `${card.fullName} is a motel manager${place}, open to ${roles} roles. ${badges.join(" · ")}.`;
}

function asStrings(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
}

export const getPublicManager = cache(async function getPublicManager(
  key: string,
): Promise<PublicManagerShare | null> {
  const lookup = key.trim().toLowerCase();
  const isId = PROFILE_ID_RE.test(lookup);
  if (!isId && (!SLUG_RE.test(lookup) || lookup.length > 48)) return null;

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return null;
  }

  const fullSelect =
    "id, share_slug, email, full_name, location, visibility, seeking_permanent, seeking_couple, seeking_relief, experience_entries, years_experience, rooms_managed, pms_systems, channel_managers_known, computer_skills, marketing_skills, open_australia_wide, preferred_states, avatar_path, guestpoint_badge";
  const legacySelect =
    "id, email, full_name, location, visibility, seeking_permanent, seeking_couple, seeking_relief, experience_entries, pms_systems";

  let profile = await admin
    .from("manager_profiles")
    .select(fullSelect)
    .or(isId ? `share_slug.eq.${lookup},id.eq.${lookup}` : `share_slug.eq.${lookup}`)
    .maybeSingle();

  if (
    profile.error &&
    /share_slug|computer_skills|marketing_skills|channel_managers_known|years_experience|rooms_managed|open_australia_wide|preferred_states|avatar_path|guestpoint_badge|schema cache/i.test(
      profile.error.message,
    )
  ) {
    if (!isId) return null;
    profile = await admin
      .from("manager_profiles")
      .select(legacySelect)
      .eq("id", lookup)
      .maybeSingle();
  }

  if (profile.error || !profile.data) return null;

  const shareSlug =
    "share_slug" in profile.data && typeof profile.data.share_slug === "string"
      ? profile.data.share_slug
      : profile.data.id;

  if (profile.data.visibility !== "public") {
    return { id: profile.data.id, shareSlug, ...PRIVATE_SHARE };
  }

  const experiences = (profile.data.experience_entries ??
    []) as ManagerExperienceEntry[];
  const roles = [
    profile.data.seeking_permanent ? "Permanent" : null,
    profile.data.seeking_couple ? "Couple" : null,
    profile.data.seeking_relief ? "Relief" : null,
  ].filter((role): role is string => Boolean(role));
  const australiaWide =
    "open_australia_wide" in profile.data && profile.data.open_australia_wide === true;
  const preferredStates = asStrings(
    "preferred_states" in profile.data ? profile.data.preferred_states : [],
  );

  let vetted = false;
  let confirmedReferences = 0;
  let introReady = false;
  if (profile.data.email) {
    const [status, references, interview] = await Promise.all([
      admin.rpc("manager_vetting_status", {
        manager_email: profile.data.email,
      }),
      admin
        .from("manager_references")
        .select("id", { count: "exact", head: true })
        .ilike("manager_email", profile.data.email)
        .eq("status", "confirmed"),
      admin
        .from("manager_interview_responses")
        .select("id", { count: "exact", head: true })
        .eq("manager_id", profile.data.id),
    ]);
    vetted = status.data === "vetted";
    confirmedReferences = references.count ?? 0;
    introReady = (interview.count ?? 0) > 0;
  }

  const storedYears = Number(
    "years_experience" in profile.data ? profile.data.years_experience : 0,
  );
  const years =
    Number.isFinite(storedYears) && storedYears > 0
      ? storedYears
      : totalExperienceYears(experiences.map((entry) => entry.duration ?? ""));
  const listedRooms = experiences.map((entry) => Number(entry.rooms) || 0);
  const storedRooms =
    "rooms_managed" in profile.data ? Number(profile.data.rooms_managed) || 0 : 0;
  const largestRooms = Math.max(storedRooms, ...listedRooms, 0);

  return {
    id: profile.data.id,
    shareSlug,
    isPublic: true,
    fullName: profile.data.full_name || null,
    location: profile.data.location || null,
    roles,
    systems: asStrings(profile.data.pms_systems),
    computerSkills: asStrings(
      "computer_skills" in profile.data ? profile.data.computer_skills : [],
    ),
    marketingSkills: asStrings(
      "marketing_skills" in profile.data ? profile.data.marketing_skills : [],
    ),
    preferredRegions: australiaWide ? ["Australia-wide"] : preferredStates,
    channelManagers: asStrings(
      "channel_managers_known" in profile.data
        ? profile.data.channel_managers_known
        : [],
    ),
    yearsLabel: experienceYearsLabel(years),
    roomsLabel: largestPropertyLabel(largestRooms),
    trustLabel: trustProofLabel({ confirmedReferences, introReady }),
    experiences: experiences.map((entry) => ({
      role: entry.role,
      motelName: entry.motel_name,
      rooms: entry.rooms,
      duration: entry.duration,
    })),
    vetted,
    firstRole: isFirstManagerRole(experiences),
    guestpoint: Boolean(
      "guestpoint_badge" in profile.data && profile.data.guestpoint_badge,
    ),
    avatarPath:
      "avatar_path" in profile.data && typeof profile.data.avatar_path === "string"
        ? profile.data.avatar_path
        : null,
  };
});
