export type SignupRole = "manager" | "owner" | "specialist";

export type Signup = {
  id: string;
  email: string;
  role: SignupRole;
  created_at: string;
};

export type CreateSignupInput = {
  email: string;
  role: SignupRole;
};

export type SignupResult =
  | { ok: true; signup: Signup; mode: "otp"; devUrl?: string; emailed?: boolean }
  | { ok: false; error: string };

export type ProfileVisibility = "public" | "private";

export type ManagerExperienceRole =
  | "Manager"
  | "Relief Manager"
  | "Assistant Manager"
  | "Receptionist";

export type ManagerExperienceEntry = {
  rooms: number;
  motel_name: string;
  /** Display string kept for existing profile and browse cards. */
  duration: string;
  duration_years?: number;
  duration_months?: number;
  food_and_beverage: boolean;
  role: ManagerExperienceRole;
};

export type BlockedEmployerInput = {
  abn: string;
  motel_name: string;
};

export type StripeIdentityStatus = "unverified" | "pending" | "verified";

export type KybStatus = "unverified" | "pending" | "verified";

export type UnmaskStatus = "pending" | "approved" | "declined";

export type PlacementStatus = "paid" | "refund_requested" | "refunded";

export type ManagerProfile = {
  id: string;
  user_id?: string | null;
  email: string;
  full_name: string;
  phone: string | null;
  location: string;
  visibility: ProfileVisibility;
  seeking_permanent: boolean;
  seeking_couple: boolean;
  seeking_relief: boolean;
  /** Whole years summed from experience durations, not the number of entries. */
  years_experience: number;
  rooms_managed: number | null;
  experience_entries: ManagerExperienceEntry[];
  pms_systems: string[];
  partner_name?: string | null;
  live_in_required?: boolean;
  has_pets?: boolean;
  has_children?: boolean;
  relocation_notice?: string | null;
  acquisition_code?: string | null;
  exp_reservations_pct?: number;
  exp_housekeeping_pct?: number;
  exp_maintenance_pct?: number;
  exp_fb_pct?: number;
  multi_division_passed?: boolean;
  stripe_identity_status?: StripeIdentityStatus;
  payg_doc_path?: string | null;
  payg_verified?: boolean;
  acic_police_doc_path?: string | null;
  acic_police_verified?: boolean;
  vevo_verified?: boolean;
  insurance_bondable?: boolean;
  crisis_prompt_id?: string | null;
  crisis_video_path?: string | null;
  avatar_path?: string | null;
  guestpoint_badge?: boolean;
  abn_work_ready?: "yes_have_abn" | "happy_to_get_abn" | "payroll_only";
  min_bedrooms_needed?: number;
  channel_managers_known?: string[];
  comfortable_hands_on_cleaning?: boolean;
  comfortable_cooking_fb?: boolean;
  open_australia_wide?: boolean;
  preferred_states?: string[];
  computer_skills?: string[];
  marketing_skills?: string[];
  share_slug?: string | null;
  vouch_score?: number;
  created_at: string;
  updated_at: string;
};

export type SaveManagerProfileInput = {
  full_name: string;
  phone?: string;
  location: string;
  visibility: ProfileVisibility;
  seeking_permanent: boolean;
  seeking_couple: boolean;
  seeking_relief: boolean;
  partner_name?: string;
  live_in_required?: boolean;
  has_pets?: boolean;
  has_children?: boolean;
  experience_entries: ManagerExperienceEntry[];
  exp_reservations_pct?: number;
  exp_housekeeping_pct?: number;
  exp_maintenance_pct?: number;
  exp_fb_pct?: number;
  pms_systems: string[];
  blocked_employers?: BlockedEmployerInput[];
  avatar_path?: string;
  abn_work_ready?: "yes_have_abn" | "happy_to_get_abn" | "payroll_only";
  min_bedrooms_needed?: number;
  channel_managers_known?: string[];
  comfortable_hands_on_cleaning?: boolean;
  comfortable_cooking_fb?: boolean;
  open_australia_wide?: boolean;
  preferred_states?: string[];
};

export type ManagerProfileResult =
  | { ok: true; profile: ManagerProfile }
  | { ok: false; error: string };

export type ReferenceStatus = "pending" | "confirmed" | "declined";

export type ReferenceTrack = "first_role_stepping_up" | "experienced_owner";

export type ManagerReference = {
  id: string;
  manager_email: string;
  owner_name: string;
  owner_email: string;
  motel_name: string;
  /** Cryptographically random. Stored as uuid; issued in 006. */
  token: string;
  motel_abn?: string | null;
  owner_phone?: string | null;
  is_generic_email?: boolean;
  abr_entity_matched?: boolean;
  sms_otp_verified?: boolean;
  q_multi_division?: string | null;
  q_financial_rating?: number | null;
  q_week_off_trust?: string | null;
  weight_multiplier?: number;
  reference_track?: ReferenceTrack | null;
  claimed_owner_id?: string | null;
  confirmed_at?: string | null;
  status: ReferenceStatus;
  created_at: string;
  updated_at: string;
};

export type CreateReferenceInput = {
  manager_email: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  motel_name: string;
  motel_abn?: string;
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type PmsTestStatus =
  | "not_started"
  | "in_progress"
  | "passed"
  | "failed";

export type ManagerPmsTest = {
  id: string;
  manager_email: string;
  system: string;
  score: number;
  status: PmsTestStatus;
  answers: Record<string, string>;
  created_at: string;
  completed_at: string;
};

export type SubmitPmsTestInput = {
  manager_email: string;
  system: string;
  answers: Record<string, string>;
};

export type MatchingStatus = "ready" | "paused" | "matched";

export type ManagerMatching = {
  id: string;
  manager_email: string;
  status: MatchingStatus;
  preferred_locations: string[];
  notes: string | null;
  updated_at: string;
  created_at: string;
};

export type SaveMatchingInput = {
  manager_email: string;
  status: MatchingStatus;
  preferred_locations: string[];
  notes?: string;
  abn_work_ready?: "yes_have_abn" | "happy_to_get_abn" | "payroll_only";
  residence_need?: "1" | "2" | "3";
  channel_managers_known?: string[];
  comfortable_hands_on_cleaning?: boolean;
  comfortable_cooking_fb?: boolean;
  open_australia_wide?: boolean;
  preferred_states?: string[];
};

export type VettingStatus = "unvetted" | "vetted";

export type CapabilityBenchmark = {
  slug: string;
  title: string;
  displayMode: "index" | "knowledgeable" | "benchmarking" | "not_taken";
  relativeIndex: number | null;
  label: string;
};

export type ManagerProgress = {
  profileComplete: boolean;
  referencesCount: number;
  confirmedReferences: number;
  pmsTestsPassed: number;
  capabilityTestsCompleted: number;
  matchingStatus: MatchingStatus | null;
  vettingStatus: VettingStatus;
  firstRole: boolean;
  crisisVideoComplete: boolean;
  paygUploaded: boolean;
  acicUploaded: boolean;
  stripeIdentityStatus: StripeIdentityStatus;
  pendingUnmaskRequests: number;
  interviewResponseCount: number;
  interviewCompleted: boolean;
};

export type InterviewTrack = "experienced" | "first_role";

export type InterviewQuestion = {
  id: string;
  track: InterviewTrack;
  sort_order: number;
  category_label: string;
  question_text: string;
  prep_seconds: number;
  max_answer_seconds: number;
  allow_retake: boolean;
};

export type InterviewAnswer = {
  id: string;
  question_id: string;
  question_snapshot: string;
  video_path: string;
  duration_seconds: number | null;
  retake_used: boolean;
  recorded_at: string;
};

export type InterviewPlan = {
  track: InterviewTrack;
  firstRole: boolean;
  crisisVideoRecorded: boolean;
  interviewResponseCount: number;
  interviewCompleted: boolean;
  questions: Array<InterviewQuestion & { response: InterviewAnswer | null }>;
};

export type ManagerTrustState = {
  crisisVideoPath: string | null;
  crisisPromptId: string | null;
  paygDocPath: string | null;
  acicPoliceDocPath: string | null;
  stripeIdentityStatus: StripeIdentityStatus;
};

export type UnmaskInboxItem = {
  id: string;
  roleOffered: string | null;
  message: string | null;
  status: UnmaskStatus;
  motelName: string;
  abn: string | null;
  suburb: string | null;
  state: string | null;
  roomCount: number | null;
};

export type OwnerManagerCard = {
  id: string;
  email: string | null;
  phone: string | null;
  contactUnlocked: boolean;
  unmaskStatus: UnmaskStatus | null;
  firstRole: boolean;
  full_name: string;
  location: string;
  visibility: ProfileVisibility;
  seeking_permanent: boolean;
  seeking_couple: boolean;
  seeking_relief: boolean;
  experience_entries: ManagerExperienceEntry[];
  pms_systems: string[];
  channelManagers: string[];
  preferredStates: string[];
  preferredPlaces: string[];
  openAustraliaWide: boolean;
  confirmedReferences: number;
  pmsTestsPassed: number;
  bestPmsScore: number | null;
  benchmarks: CapabilityBenchmark[];
  vettingStatus: VettingStatus;
  matchingStatus: MatchingStatus | null;
  interviewResponseCount: number;
  interviewCompleted: boolean;
  multiDivisionPassed: boolean;
  paygVerified: boolean;
  acicVerified: boolean;
  vevoVerified: boolean;
  insuranceBondable: boolean;
  crisisVideoComplete: boolean;
  avatarUrl: string | null;
  guestpointBadge: boolean;
};

export type InterviewChapter = {
  chapter: number;
  category: string;
  question: string;
  recorded: boolean;
  videoUrl: string | null;
};

export type InterviewPlayback = {
  managerName: string;
  locked: boolean;
  chapters: InterviewChapter[];
};

export type ManagerAuditTrail = {
  stripeIdentityStatus: StripeIdentityStatus;
  paygVerified: boolean;
  vouchConfirmed: boolean;
  abrEntityMatched: boolean;
  weightMultiplier: number;
  acicVerified: boolean;
  vevoVerified: boolean;
  bondable: boolean;
  pmsPassed: boolean;
  bestPmsScore: number | null;
  benchmarks: CapabilityBenchmark[];
  multiDivisionPassed: boolean;
  firstRole: boolean;
  reservationsPct: number;
  housekeepingPct: number;
  maintenancePct: number;
  fbPct: number;
};

export type OwnerPlacementCard = {
  id: string;
  managerName: string;
  amountAud: number;
  status: PlacementStatus;
  hiredAt: string | null;
  guaranteeExpiresAt: string | null;
};

export type OwnerOpening = {
  id: string;
  motelName: string;
  roleType: "permanent" | "couple" | "relief";
  location: string;
  bookingSystem: string | null;
  summary: string;
  liveIn: boolean;
  openToFirstRole: boolean;
  hideMotelName?: boolean;
  status: "open" | "closed";
  emailedCount: number;
  createdAt: string;
};

export type ManagerOpening = {
  id: string;
  motelName: string;
  roleType: "permanent" | "couple" | "relief";
  location: string;
  bookingSystem: string | null;
  summary: string;
  liveIn: boolean;
  createdAt: string;
  shared: boolean;
  summaryLines: string[];
  cleaningWarning?: boolean;
  skillWarning?: string | null;
};

export type OwnerKyb = {
  fullName: string;
  email: string;
  phone: string;
  motelName: string;
  ownershipAcknowledged: boolean;
  abn: string;
  suburb: string;
  state: string;
  roomCount: string;
  accommodationType: "none" | "motel_guest_room" | "1_bed" | "2_bed" | "3_bed";
  primaryPms: string;
  channelManager: string;
  receptionHours: string;
  cleaning: "supervise_only" | "strip_and_laundry_help" | "hands_on_daily_cleaning";
  maintenance: "trades_only" | "grounds_pool_basic" | "hands_on_repairs";
  pets: "yes" | "small_pet_considered" | "no";
  restaurant: "none" | "breakfast_trays_only" | "restaurant_bar_service" | "cooking_required";
  kybStatus: KybStatus;
  stripeIdentityStatus: StripeIdentityStatus;
  councilRatesSaved: boolean;
};

export type ManagerBlocklist = {
  id: string;
  manager_id: string;
  blocked_abn: string;
  blocked_motel_name: string | null;
};

export type OwnerProfile = {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  motel_name: string;
  abn: string | null;
  suburb: string | null;
  state: string | null;
  room_count: number | null;
  kyb_status: KybStatus;
  council_rates_doc_path: string | null;
  stripe_identity_status: StripeIdentityStatus;
  created_at: string;
  updated_at: string;
};

export type CrisisPrompt = {
  id: string;
  title: string;
  scenario: string;
  sort_order: number;
};

export type UnmaskRequest = {
  id: string;
  manager_id: string;
  owner_id: string;
  role_offered: string | null;
  message: string | null;
  status: UnmaskStatus;
  created_at: string;
  updated_at: string;
};

export type Placement = {
  id: string;
  manager_id: string;
  owner_id: string;
  stripe_session_id: string | null;
  amount_aud: number;
  status: PlacementStatus;
  hired_at: string | null;
  guarantee_expires_at: string | null;
  created_at: string;
};

/** Mirrors public.manager_vetting_status and public.manager_audit_badges. */
export type ManagerAuditBadges = {
  paygVerified: boolean;
  acicVerified: boolean;
  crisisVideoComplete: boolean;
  bondable: boolean;
};
