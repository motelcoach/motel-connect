import type { ManagerExperienceEntry } from "@/lib/types";

const HELD_MANAGER_ROLES = new Set(["Manager", "Relief Manager"]);

/** True when no listed role is Manager or Relief Manager. */
export function isFirstManagerRole(
  entries: ManagerExperienceEntry[] | null | undefined,
) {
  if (!entries || entries.length === 0) return true;
  return !entries.some((entry) => HELD_MANAGER_ROLES.has(entry.role));
}
