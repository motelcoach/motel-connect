export const ACCOMMODATION_TYPES = [
  "none",
  "motel_guest_room",
  "1_bed",
  "2_bed",
  "3_bed",
] as const;
export const CLEANING_EXPECTATIONS = [
  "supervise_only",
  "strip_and_laundry_help",
  "hands_on_daily_cleaning",
] as const;
export const MAINTENANCE_EXPECTATIONS = [
  "trades_only",
  "grounds_pool_basic",
  "hands_on_repairs",
] as const;
export const PETS_ALLOWED = ["yes", "small_pet_considered", "no"] as const;
export const RESTAURANT_TASKS = [
  "none",
  "breakfast_trays_only",
  "restaurant_bar_service",
  "cooking_required",
] as const;
export const PLACEMENT_CATEGORIES = ["relief", "permanent"] as const;
export const TEAM_PREFERENCES = ["individual", "couple", "no_preference"] as const;
export const PAY_STRUCTURES = ["abn_daily", "salary_super_package"] as const;
export const SALARY_SCOPES = ["single", "combined_couple"] as const;
export const ABN_WORK_READY = [
  "yes_have_abn",
  "happy_to_get_abn",
  "payroll_only",
] as const;
export const RESIDENCE_NEEDS = ["1", "2", "3"] as const;

export const PMS_OPTIONS = [
  "RMS",
  "GuestPoint",
  "Cloudbeds",
  "Resly",
  "Little Hotelier",
  "Opera",
  "Other",
] as const;

export const CHANNEL_MANAGER_OPTIONS = [
  "Same as booking software (e.g. RMS)",
  "SiteMinder",
  "Little Hotelier",
  "Staah",
  "None / Manual",
  "Other",
] as const;

export const SAME_AS_BOOKING = CHANNEL_MANAGER_OPTIONS[0];

export const MANAGER_CHANNEL_OPTIONS = CHANNEL_MANAGER_OPTIONS.filter(
  (item) => item !== SAME_AS_BOOKING,
);

export const COMPUTER_SKILLS = [
  "Microsoft Word",
  "Microsoft Excel",
  "Microsoft Outlook",
] as const;

export const MARKETING_SKILLS = [
  "Social Media",
  "Facebook",
  "Instagram",
  "YouTube",
  "Photography",
] as const;

export type AccommodationType = (typeof ACCOMMODATION_TYPES)[number];
export type CleaningExpectation = (typeof CLEANING_EXPECTATIONS)[number];
export type MaintenanceExpectation = (typeof MAINTENANCE_EXPECTATIONS)[number];
export type PetsAllowed = (typeof PETS_ALLOWED)[number];
export type RestaurantTasks = (typeof RESTAURANT_TASKS)[number];
export type PlacementCategory = (typeof PLACEMENT_CATEGORIES)[number];
export type TeamPreference = (typeof TEAM_PREFERENCES)[number];
export type PayStructure = (typeof PAY_STRUCTURES)[number];
export type SalaryScope = (typeof SALARY_SCOPES)[number];
export type AbnWorkReady = (typeof ABN_WORK_READY)[number];
export type ResidenceNeed = (typeof RESIDENCE_NEEDS)[number];

export type PropertyDefaults = {
  roomCount: string;
  accommodationType: AccommodationType;
  primaryPms: string;
  channelManager: string;
  receptionHours: string;
  cleaning: CleaningExpectation;
  maintenance: MaintenanceExpectation;
  pets: PetsAllowed;
  restaurant: RestaurantTasks;
};

export const DEFAULT_PROPERTY: PropertyDefaults = {
  roomCount: "",
  accommodationType: "1_bed",
  primaryPms: "",
  channelManager: "",
  receptionHours: "",
  cleaning: "strip_and_laundry_help",
  maintenance: "grounds_pool_basic",
  pets: "no",
  restaurant: "none",
};

const ACCOMMODATION_LABEL: Record<AccommodationType, string> = {
  none: "None provided",
  motel_guest_room: "Motel studio / guest room — common for relief",
  "1_bed": "1 Bedroom",
  "2_bed": "2 Bedroom",
  "3_bed": "3 Bedroom",
};

const CLEANING_LABEL: Record<CleaningExpectation, string> = {
  supervise_only: "Supervise cleaning",
  strip_and_laundry_help: "Strip rooms and help with laundry",
  hands_on_daily_cleaning: "Hands-on daily cleaning",
};

const MAINTENANCE_LABEL: Record<MaintenanceExpectation, string> = {
  trades_only: "Call trades for repairs",
  grounds_pool_basic: "Grounds, pool, and basic upkeep",
  hands_on_repairs: "Hands-on repairs",
};

const PETS_LABEL: Record<PetsAllowed, string> = {
  yes: "Pet friendly",
  small_pet_considered: "Pets considered",
  no: "No pets",
};

const RESTAURANT_LABEL: Record<RestaurantTasks, string> = {
  none: "No restaurant work",
  breakfast_trays_only: "Breakfast trays only",
  restaurant_bar_service: "Restaurant and bar service",
  cooking_required: "Cooking required",
};

const TEAM_LABEL: Record<TeamPreference, string> = {
  individual: "Individual",
  couple: "Couple",
  no_preference: "No preference",
};

const ABN_LABEL: Record<AbnWorkReady, string> = {
  yes_have_abn: "Yes",
  happy_to_get_abn: "No",
  payroll_only: "Employee only",
};

export function accommodationLabel(value: AccommodationType) {
  return ACCOMMODATION_LABEL[value];
}

export function cleaningLabel(value: CleaningExpectation) {
  return CLEANING_LABEL[value];
}

export function maintenanceLabel(value: MaintenanceExpectation) {
  return MAINTENANCE_LABEL[value];
}

export function petsLabel(value: PetsAllowed) {
  return PETS_LABEL[value];
}

export function restaurantLabel(value: RestaurantTasks) {
  return RESTAURANT_LABEL[value];
}

export function teamLabel(value: TeamPreference) {
  return TEAM_LABEL[value];
}

export function abnReadyLabel(value: AbnWorkReady) {
  return ABN_LABEL[value];
}

export function isAccommodationType(value: string): value is AccommodationType {
  return ACCOMMODATION_TYPES.includes(value as AccommodationType);
}

export function isCleaning(value: string): value is CleaningExpectation {
  return CLEANING_EXPECTATIONS.includes(value as CleaningExpectation);
}

export function isMaintenance(value: string): value is MaintenanceExpectation {
  return MAINTENANCE_EXPECTATIONS.includes(value as MaintenanceExpectation);
}

export function isPets(value: string): value is PetsAllowed {
  return PETS_ALLOWED.includes(value as PetsAllowed);
}

export function isRestaurant(value: string): value is RestaurantTasks {
  return RESTAURANT_TASKS.includes(value as RestaurantTasks);
}

export function isPlacement(value: string): value is PlacementCategory {
  return PLACEMENT_CATEGORIES.includes(value as PlacementCategory);
}

export function isTeam(value: string): value is TeamPreference {
  return TEAM_PREFERENCES.includes(value as TeamPreference);
}

export function isPay(value: string): value is PayStructure {
  return PAY_STRUCTURES.includes(value as PayStructure);
}

export function isSalaryScope(value: string): value is SalaryScope {
  return SALARY_SCOPES.includes(value as SalaryScope);
}

export function isAbnReady(value: string): value is AbnWorkReady {
  return ABN_WORK_READY.includes(value as AbnWorkReady);
}

export function bedroomsFor(type: AccommodationType | null | undefined) {
  if (type === "none" || type === "motel_guest_room") return 0;
  if (type === "1_bed") return 1;
  if (type === "2_bed") return 2;
  if (type === "3_bed") return 3;
  return null;
}

export function publicMotelLabel(input: {
  hideMotelName?: boolean;
  motelName: string;
  roomCount: number | null;
  location: string;
  state?: string | null;
}) {
  if (!input.hideMotelName) {
    return { title: input.motelName.trim(), place: input.location.trim() };
  }
  const title =
    input.roomCount && input.roomCount > 0
      ? `${input.roomCount}-Room Motel`
      : "Motel";
  const place = [input.location.trim(), input.state?.trim()]
    .filter(Boolean)
    .join(", ");
  return { title, place };
}

export function residenceNeedFromProfile(input: {
  liveIn?: boolean | null;
  minBedrooms?: number | null;
}): ResidenceNeed {
  const bedrooms = input.minBedrooms ?? 0;
  if (bedrooms >= 3) return "3";
  if (bedrooms >= 2) return "2";
  return "1";
}

export function bedroomsForNeed(need: ResidenceNeed) {
  if (need === "3") return 3;
  if (need === "2") return 2;
  return 1;
}

function money(value: number) {
  return `$${value.toLocaleString("en-AU")}`;
}

function moneyRange(min: number | null, max: number | null) {
  if (min && max) return `${money(min)}–${money(max)}`;
  if (min) return money(min);
  if (max) return `Up to ${money(max)}`;
  return null;
}

export function payPackageLine(input: {
  payStructure: PayStructure | null;
  dailyMin: number | null;
  dailyMax: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  includesAccomAndBills: boolean;
  salaryScope?: SalaryScope | null;
}) {
  if (input.payStructure === "abn_daily") {
    const range = moneyRange(input.dailyMin, input.dailyMax);
    return range ? `${range}/day on ABN` : "Daily rate on ABN";
  }
  const range = moneyRange(input.salaryMin, input.salaryMax);
  const scope =
    input.salaryScope === "combined_couple"
      ? "combined couple package"
      : input.salaryScope === "single"
        ? "per person"
        : null;
  if (!range) {
    return scope ? `Salary + Super, ${scope}` : "Salary + Super";
  }
  const tail = input.includesAccomAndBills ? " (incl. accom & bills)" : "";
  return scope
    ? `${range} + Super, ${scope}${tail}`
    : input.includesAccomAndBills
      ? `${range} + Super (incl. accom & bills)`
      : `${range} + Super`;
}

export type RoleSummaryInput = {
  motelName: string;
  location: string;
  roomCount: number | null;
  accommodationType: AccommodationType | null;
  pets: PetsAllowed | null;
  bookingSystem: string | null;
  channelManager: string | null;
  receptionHours: string | null;
  cleaning: CleaningExpectation | null;
  maintenance: MaintenanceExpectation | null;
  restaurant: RestaurantTasks | null;
  rosterNotes: string | null;
  payStructure: PayStructure | null;
  dailyMin: number | null;
  dailyMax: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  includesAccomAndBills: boolean;
  hideMotelName?: boolean;
  state?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  datesFlexible?: boolean;
  immediateStart?: boolean;
  willingToTrain?: boolean;
  salaryScope?: SalaryScope | null;
  computerRequired?: string[];
  marketingRequired?: string[];
};

export function missingListedSkills(required: string[], known: string[]) {
  const have = new Set(known.map((item) => item.trim().toLowerCase()));
  return required.filter(
    (item) => item.trim() && !have.has(item.trim().toLowerCase()),
  );
}

function prettyDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function roleSummaryLines(role: RoleSummaryInput) {
  const lines: string[] = [];
  const shown = publicMotelLabel(role);
  const place = [shown.title, shown.place].filter(Boolean).join(" · ");
  if (place) lines.push(place);
  if (role.roomCount && role.roomCount > 0) lines.push(`${role.roomCount} rooms`);

  const residence = [
    role.accommodationType ? accommodationLabel(role.accommodationType) : null,
    role.pets ? petsLabel(role.pets) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (residence) lines.push(residence);

  const systems = [role.bookingSystem?.trim(), role.channelManager?.trim()]
    .filter(Boolean)
    .join(" · ");
  if (systems) lines.push(systems);
  if (role.willingToTrain && role.bookingSystem?.trim()) {
    lines.push(`Training provided on ${role.bookingSystem.trim()}`);
  }
  if (role.computerRequired && role.computerRequired.length > 0) {
    lines.push(`Computer: ${role.computerRequired.join(", ")}`);
  }
  if (role.marketingRequired && role.marketingRequired.length > 0) {
    lines.push(`Marketing: ${role.marketingRequired.join(", ")}`);
  }
  if (role.receptionHours?.trim()) {
    lines.push(`Reception ${role.receptionHours.trim()}`);
  }

  const tasks = [
    role.cleaning ? cleaningLabel(role.cleaning) : null,
    role.maintenance ? maintenanceLabel(role.maintenance) : null,
    role.restaurant && role.restaurant !== "none"
      ? restaurantLabel(role.restaurant)
      : null,
  ].filter(Boolean);
  if (tasks.length > 0) lines.push(tasks.join(" · "));
  if (role.immediateStart) lines.push("Immediate start");
  if (role.startDate) lines.push(`Start ${prettyDate(role.startDate)}`);
  if (role.endDate) lines.push(`Until ${prettyDate(role.endDate)}`);
  if (role.datesFlexible) lines.push("Dates flexible");
  if (role.rosterNotes?.trim()) lines.push(role.rosterNotes.trim());
  if (role.payStructure) lines.push(payPackageLine(role));
  return lines;
}

export type ManagerFit = {
  seekingPermanent: boolean;
  seekingCouple: boolean;
  seekingRelief: boolean;
  hasPets: boolean;
  liveInRequired: boolean;
  minBedrooms: number;
  abnWorkReady: AbnWorkReady;
  comfortableCooking: boolean;
  foodBeverageExperience: boolean;
  comfortableHandsOnCleaning: boolean;
};

export type OpeningFit = {
  placementCategory: PlacementCategory;
  teamPreference: TeamPreference;
  petsAllowed: PetsAllowed | null;
  accommodationType: AccommodationType | null;
  payStructure: PayStructure | null;
  restaurantTasks: RestaurantTasks | null;
  cleaning: CleaningExpectation | null;
};

function wantsIndividual(manager: ManagerFit) {
  if (manager.seekingPermanent) return true;
  return manager.seekingRelief && !manager.seekingCouple;
}

export function openingFitsManager(manager: ManagerFit, opening: OpeningFit) {
  if (opening.placementCategory === "relief" && !manager.seekingRelief) {
    return false;
  }
  if (opening.placementCategory === "permanent") {
    const permanentFit =
      opening.teamPreference === "couple"
        ? manager.seekingCouple
        : opening.teamPreference === "individual"
          ? manager.seekingPermanent
          : manager.seekingPermanent || manager.seekingCouple;
    if (!permanentFit) return false;
  }
  if (opening.teamPreference === "couple" && !manager.seekingCouple) return false;
  if (opening.teamPreference === "individual" && !wantsIndividual(manager)) {
    return false;
  }

  if (manager.hasPets && opening.petsAllowed === "no") return false;

  if (manager.liveInRequired && opening.accommodationType) {
    if (opening.accommodationType === "none") return false;
    const onsite =
      opening.accommodationType === "motel_guest_room" ||
      opening.accommodationType === "1_bed" ||
      opening.accommodationType === "2_bed" ||
      opening.accommodationType === "3_bed";
    if (opening.placementCategory === "relief") {
      if (!onsite) return false;
    } else {
      const bedrooms = bedroomsFor(opening.accommodationType);
      if (bedrooms === null || bedrooms < manager.minBedrooms) return false;
    }
  }

  if (
    opening.payStructure === "abn_daily" &&
    manager.abnWorkReady !== "yes_have_abn"
  ) {
    return false;
  }

  if (
    opening.restaurantTasks === "cooking_required" &&
    !manager.comfortableCooking &&
    !manager.foodBeverageExperience
  ) {
    return false;
  }

  return true;
}
