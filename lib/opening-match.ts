import { CORRIDORS } from "@/lib/corridors";

export const OPENING_ROLES = ["permanent", "couple", "relief"] as const;

export type OpeningRole = (typeof OPENING_ROLES)[number];

export const OPENING_SYSTEMS = [
  "Any",
  "RMS",
  "Cloudbeds",
  "GuestPoint",
  "Resly",
  "Opera",
] as const;

const ROLE_LABEL: Record<OpeningRole, string> = {
  permanent: "Permanent",
  couple: "Couple",
  relief: "Relief",
};

export function openingRoleLabel(role: OpeningRole) {
  return ROLE_LABEL[role];
}

export function isOpeningRole(value: string): value is OpeningRole {
  return OPENING_ROLES.includes(value as OpeningRole);
}

export function seeksRole(
  flags: {
    seeking_permanent: boolean;
    seeking_couple: boolean;
    seeking_relief: boolean;
  },
  role: OpeningRole,
) {
  if (role === "permanent") return flags.seeking_permanent;
  if (role === "couple") return flags.seeking_couple;
  return flags.seeking_relief;
}

export function bookingSoftwareFits(
  managerSystems: string[],
  required: string | null | undefined,
) {
  const want = required?.trim().toLowerCase() ?? "";
  if (!want || want === "any") return true;
  return managerSystems.some((system) => system.trim().toLowerCase() === want);
}

export function isAuState(value: string): value is (typeof AU_STATES)[number] {
  return (AU_STATES as readonly string[]).includes(value);
}

export const AU_STATES = [
  "QLD",
  "NSW",
  "VIC",
  "SA",
  "WA",
  "TAS",
  "NT",
  "ACT",
] as const;

export function regionFit(input: {
  openAustraliaWide: boolean;
  preferredStates: string[];
  postLocation: string;
  postState: string | null;
  places: string[];
}) {
  if (input.openAustraliaWide) return true;
  const fromColumn = input.postState?.trim().toUpperCase() ?? "";
  const fromText =
    AU_STATES.find((code) =>
      new RegExp(`\\b${code}\\b`, "i").test(input.postLocation),
    ) ?? "";
  const state = AU_STATES.includes(fromColumn as (typeof AU_STATES)[number])
    ? fromColumn
    : fromText;
  const wanted = new Set(
    input.preferredStates.map((item) => item.trim().toUpperCase()),
  );
  if (state && wanted.has(state)) return true;
  return locationsFit(input.postLocation, input.places);
}

export function locationsFit(postLocation: string, places: string[]) {
  const post = postLocation.trim().toLowerCase();
  if (post.length < 3) return false;

  const cleaned = places
    .map((place) => place.trim().toLowerCase())
    .filter((place) => place.length >= 3);

  if (
    cleaned.some((place) => post.includes(place) || place.includes(post))
  ) {
    return true;
  }

  const postCorridors = CORRIDORS.filter((corridor) =>
    corridor.matches(postLocation),
  );
  return cleaned.some((place) =>
    postCorridors.some((corridor) => corridor.matches(place)),
  );
}
