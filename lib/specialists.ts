export const SPECIALIST_PRACTICES = [
  { id: "accounts", label: "Accountant" },
  { id: "marketer", label: "Marketer" },
  { id: "motel_broker", label: "Motel broker" },
  { id: "finance_broker", label: "Finance broker" },
  { id: "revenue_manager", label: "Revenue manager" },
  { id: "coach", label: "Coach" },
  { id: "pms_provider", label: "PMS provider" },
  { id: "channel_manager", label: "Channel manager" },
] as const;

export const SPECIALIST_HELPS = [
  { id: "owners", label: "Motel owners" },
  { id: "managers", label: "Motel managers" },
  { id: "both", label: "Both" },
] as const;

export const AU_STATES = ["QLD", "NSW", "VIC", "SA", "WA", "TAS", "NT", "ACT"] as const;

export type SpecialistPractice = (typeof SPECIALIST_PRACTICES)[number]["id"];
export type SpecialistHelps = (typeof SPECIALIST_HELPS)[number]["id"];

export type SpecialistProfile = {
  practice: SpecialistPractice;
  businessName: string;
  abn: string;
  states: string[];
  helps: SpecialistHelps;
  summary: string;
};

export function isSpecialistPractice(value: string): value is SpecialistPractice {
  return SPECIALIST_PRACTICES.some((item) => item.id === value);
}

export function isSpecialistHelps(value: string): value is SpecialistHelps {
  return SPECIALIST_HELPS.some((item) => item.id === value);
}
