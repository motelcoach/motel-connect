"use client";

import { FormEvent, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { lookupAustralianBusiness } from "@/app/actions/abr";
import {
  saveManagerProfile,
  saveOnboardingProgress,
} from "@/app/actions/manager-profile";
import {
  bedroomsForNeed,
  isAbnReady,
  residenceNeedFromProfile,
} from "@/lib/recruitment";
import { ProfilePhotoField } from "@/components/manager/ProfilePhotoField";
import {
  RecruitmentPrefs,
  type RecruitmentPrefValues,
} from "@/components/manager/RecruitmentPrefs";
import { formatAbn } from "@/lib/abr";
import { formatExperienceDuration } from "@/lib/experience-years";
import type {
  ManagerExperienceEntry,
  ManagerExperienceRole,
  ManagerProfile,
  ProfileVisibility,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const PMS_OPTIONS = [
  "RMS",
  "Cloudbeds",
  "GuestPoint",
  "Resly",
  "Opera",
  "PmsXpress",
  "Little Hotelier",
  "RoomKey",
  "Other",
];

const ROLE_OPTIONS: ManagerExperienceRole[] = [
  "Manager",
  "Relief Manager",
  "Assistant Manager",
  "Receptionist",
];

const TOTAL_STEPS = 5;

type ManagerOnboardingProps = {
  email: string;
  initialProfile?: ManagerProfile | null;
  initialBlockedEmployers?: BlockedEmployer[];
  initialAvatarUrl?: string | null;
  approvedSoftware?: string[];
};

type Step = 1 | 2 | 3 | 4 | 5;

type ExperienceDraft = {
  rooms: string;
  motel_name: string;
  duration_years: string;
  duration_months: string;
  food_and_beverage: "Y" | "N";
  role: ManagerExperienceRole;
};

type BlockedEmployer = {
  abn: string;
  motel_name: string;
};

function emptyExperience(): ExperienceDraft {
  return {
    rooms: "",
    motel_name: "",
    duration_years: "",
    duration_months: "",
    food_and_beverage: "N",
    role: "Manager",
  };
}

function durationParts(entry: ManagerExperienceEntry) {
  if (entry.duration_years != null || entry.duration_months != null) {
    return {
      years: String(entry.duration_years ?? 0),
      months: String(entry.duration_months ?? 0),
    };
  }

  const text = entry.duration ?? "";
  const years = text.match(/(\d+)\s*year/i);
  const months = text.match(/(\d+)\s*month/i);
  if (years || months) {
    return {
      years: years?.[1] ?? "0",
      months: months?.[1] ?? "0",
    };
  }

  const amount = text.match(/(\d+)/);
  return { years: amount?.[1] ?? "", months: amount ? "0" : "" };
}

function experienceDrafts(entries: ManagerExperienceEntry[]): ExperienceDraft[] {
  if (entries.length === 0) return [emptyExperience()];

  return entries.map((entry) => {
    const duration = durationParts(entry);
    return {
      rooms: entry.rooms ? String(entry.rooms) : "",
      motel_name: entry.motel_name ?? "",
      duration_years: duration.years,
      duration_months: duration.months,
      food_and_beverage: entry.food_and_beverage ? "Y" : "N",
      role: ROLE_OPTIONS.includes(entry.role) ? entry.role : "Manager",
    };
  });
}

let resumeStep: Step | null = null;

export function ManagerOnboarding({
  email,
  initialProfile = null,
  initialBlockedEmployers = [],
  initialAvatarUrl = null,
  approvedSoftware = [],
}: ManagerOnboardingProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(resumeStep ?? 1);
  const allowSubmit = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState(initialProfile?.full_name ?? "");
  const [phone, setPhone] = useState(initialProfile?.phone ?? "");
  const [location, setLocation] = useState(initialProfile?.location ?? "");
  const [hasPets, setHasPets] = useState(Boolean(initialProfile?.has_pets));
  const [hasChildren, setHasChildren] = useState(
    Boolean(initialProfile?.has_children),
  );
  const [visibility, setVisibility] = useState<ProfileVisibility>(
    initialProfile?.visibility === "private" ? "private" : "public",
  );
  const [abrQuery, setAbrQuery] = useState("");
  const [abrNotice, setAbrNotice] = useState<string | null>(null);
  const [abrResults, setAbrResults] = useState<BlockedEmployer[]>([]);
  const [blockedEmployers, setBlockedEmployers] = useState<BlockedEmployer[]>(
    initialBlockedEmployers,
  );
  const [abrPending, setAbrPending] = useState(false);
  const [seekingPermanent, setSeekingPermanent] = useState(
    initialProfile ? initialProfile.seeking_permanent : true,
  );
  const [seekingCouple, setSeekingCouple] = useState(
    initialProfile?.seeking_couple ?? false,
  );
  const [seekingRelief, setSeekingRelief] = useState(
    initialProfile?.seeking_relief ?? false,
  );
  const [partnerName, setPartnerName] = useState(
    initialProfile?.partner_name ?? "",
  );
  const [experiences, setExperiences] = useState<ExperienceDraft[]>(() =>
    experienceDrafts(initialProfile?.experience_entries ?? []),
  );
  const [pmsSystems, setPmsSystems] = useState<string[]>(
    initialProfile?.pms_systems ?? [],
  );
  const [avatarPath, setAvatarPath] = useState(
    initialProfile?.avatar_path ?? "",
  );
  const [recruitment, setRecruitment] = useState<RecruitmentPrefValues>({
    residence: residenceNeedFromProfile({
      liveIn: initialProfile?.live_in_required,
      minBedrooms: initialProfile?.min_bedrooms_needed,
    }),
    abnReady: isAbnReady(initialProfile?.abn_work_ready ?? "")
      ? initialProfile?.abn_work_ready ?? "yes_have_abn"
      : "yes_have_abn",
    channels: initialProfile?.channel_managers_known ?? [],
    handsOnCleaning: initialProfile?.comfortable_hands_on_cleaning ?? true,
    cooking: initialProfile?.comfortable_cooking_fb ?? false,
  });

  const progress = useMemo(() => (step / TOTAL_STEPS) * 100, [step]);

  useEffect(() => {
    allowSubmit.current = step === TOTAL_STEPS;
  }, [step]);
  const pmsChoices = useMemo(() => {
    const extras = pmsSystems.filter((system) => !PMS_OPTIONS.includes(system));
    const approved = approvedSoftware.filter(
      (system) =>
        !PMS_OPTIONS.some((option) => option.toLowerCase() === system.toLowerCase()),
    );
    return [...PMS_OPTIONS, ...approved, ...extras.filter((system) => !approved.includes(system))];
  }, [approvedSoftware, pmsSystems]);

  function togglePms(system: string) {
    setPmsSystems((current) =>
      current.includes(system)
        ? current.filter((item) => item !== system)
        : [...current, system],
    );
  }

  function updateExperience(
    index: number,
    field: keyof ExperienceDraft,
    value: string,
  ) {
    setExperiences((current) =>
      current.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              [field]:
                field === "role" ? (value as ManagerExperienceRole) : value,
            }
          : entry,
      ),
    );
  }

  function addExperience() {
    setExperiences((current) => [...current, emptyExperience()]);
  }

  function removeExperience(index: number) {
    setExperiences((current) =>
      current.length === 1
        ? current
        : current.filter((_, entryIndex) => entryIndex !== index),
    );
  }

  function validateExperiences(): ManagerExperienceEntry[] | null {
    const cleaned: ManagerExperienceEntry[] = [];

    for (const entry of experiences) {
      const motelName = entry.motel_name.trim();
      const rooms = Number(entry.rooms);
      const years = Number(entry.duration_years);
      const months = Number(entry.duration_months === "" ? 0 : entry.duration_months);

      if (
        !motelName ||
        !Number.isFinite(rooms) ||
        rooms <= 0 ||
        !Number.isInteger(years) ||
        years < 0 ||
        years > 60 ||
        !Number.isInteger(months) ||
        months < 0 ||
        months > 11 ||
        years + months <= 0
      ) {
        setError(
          "Each property needs a motel name, room count, and time in years and months.",
        );
        return null;
      }

      cleaned.push({
        rooms: Math.floor(rooms),
        motel_name: motelName,
        duration: formatExperienceDuration(years, months),
        duration_years: years,
        duration_months: months,
        food_and_beverage: entry.food_and_beverage === "Y",
        role: entry.role,
      });
    }

    return cleaned;
  }

  function addBlockedEmployer(employer: BlockedEmployer) {
    setBlockedEmployers((current) =>
      current.some((item) => item.abn === employer.abn)
        ? current
        : [...current, employer],
    );
  }

  async function searchEmployers() {
    setError(null);
    setAbrNotice(null);
    setAbrPending(true);
    const result = await lookupAustralianBusiness(abrQuery);
    setAbrPending(false);

    if (!result.ok) {
      setAbrResults([]);
      setAbrNotice(result.error);
      return;
    }

    setAbrResults(
      result.results.map((match) => ({
        abn: match.abn,
        motel_name: match.name,
      })),
    );
    setAbrNotice(result.notice);
  }

  function goNext() {
    setError(null);
    if (isPending) return;

    if (step === 1 && (!fullName.trim() || !location.trim())) {
      setError("Add your name and location to continue.");
      return;
    }

    if (step === 3 && !seekingPermanent && !seekingCouple && !seekingRelief) {
      setError("Select at least one role type.");
      return;
    }

    const cleanedExperiences = step === 4 ? validateExperiences() : null;
    if (step === 4 && !cleanedExperiences) return;

    const nextStep = (step + 1) as Step;
    startTransition(async () => {
      const result = await saveOnboardingProgress({
        full_name: fullName,
        phone,
        location,
        has_pets: hasPets,
        has_children: hasChildren,
        ...(avatarPath ? { avatar_path: avatarPath } : {}),
        ...(step >= 2
          ? {
              visibility,
              saveBlocklist: true,
              blocked_employers: blockedEmployers,
            }
          : {}),
        ...(step >= 3
          ? {
              seeking_permanent: seekingPermanent,
              seeking_couple: seekingCouple,
              seeking_relief: seekingRelief,
              partner_name: partnerName,
              min_bedrooms_needed: bedroomsForNeed(recruitment.residence),
              abn_work_ready: recruitment.abnReady,
              comfortable_hands_on_cleaning: recruitment.handsOnCleaning,
              comfortable_cooking_fb: recruitment.cooking,
            }
          : {}),
        ...(step >= 4 && cleanedExperiences
          ? { experience_entries: cleanedExperiences }
          : {}),
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }
      resumeStep = nextStep;
      setStep(nextStep);
    });
  }

  function goBack() {
    setError(null);
    setStep((current) => {
      const previous = current > 1 ? ((current - 1) as Step) : current;
      resumeStep = previous;
      return previous;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (step !== 5 || isPending || !allowSubmit.current) {
      return;
    }

    setError(null);

    const cleanedExperiences = validateExperiences();
    if (!cleanedExperiences) {
      setStep(4);
      return;
    }

    if (pmsSystems.length === 0) {
      setError("Select at least one booking system you know.");
      return;
    }

    startTransition(async () => {
      const result = await saveManagerProfile({
        full_name: fullName,
        phone,
        location,
        visibility,
        seeking_permanent: seekingPermanent,
        seeking_couple: seekingCouple,
        seeking_relief: seekingRelief,
        partner_name: partnerName,
        live_in_required: true,
        has_pets: hasPets,
        abn_work_ready: recruitment.abnReady,
        min_bedrooms_needed: bedroomsForNeed(recruitment.residence),
        comfortable_hands_on_cleaning: recruitment.handsOnCleaning,
        comfortable_cooking_fb: recruitment.cooking,
        has_children: hasChildren,
        experience_entries: cleanedExperiences,
        pms_systems: pmsSystems,
        blocked_employers: blockedEmployers,
        ...(avatarPath ? { avatar_path: avatarPath } : {}),
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.push("/motel-manager/hub");
    });
  }

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/motel-manager"
            className="font-serif text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
          <p className="text-sm font-medium text-emerald-800 sm:text-base">
            Manager setup · Step {step} of {TOTAL_STEPS}
          </p>
        </div>

        <div className="mt-6 h-2 overflow-hidden rounded-full bg-emerald-100">
          <div
            className="h-full rounded-full bg-emerald-800 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <p className="text-base text-slate-500">Signed up as</p>
          <p className="text-lg font-semibold text-slate-900">{email}</p>

          <form onSubmit={handleSubmit} className="mt-8">
            {step === 1 ? (
              <div className="space-y-5">
                <h1 className="font-serif text-3xl font-medium text-slate-900 sm:text-4xl">
                  Tell us about you
                </h1>
                <div className="mt-6">
                  <ProfilePhotoField
                    name={fullName || email}
                    initialUrl={initialAvatarUrl}
                    onSaved={setAvatarPath}
                  />
                </div>
                <label className="block text-left">
                  <span className="mb-2 block text-base font-semibold text-slate-800">
                    Full name
                  </span>
                  <input
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                    placeholder="Alex Morgan"
                    required
                  />
                </label>
                <label className="block text-left">
                  <span className="mb-2 block text-base font-semibold text-slate-800">
                    Phone (optional)
                  </span>
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                    placeholder="0400 000 000"
                  />
                </label>
                <label className="block text-left">
                  <span className="mb-2 block text-base font-semibold text-slate-800">
                    Location
                  </span>
                  <input
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                    placeholder="Cairns, QLD"
                    required
                  />
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { label: "Pets", checked: hasPets, onChange: setHasPets },
                    {
                      label: "Children",
                      checked: hasChildren,
                      onChange: setHasChildren,
                    },
                  ].map((option) => (
                    <label
                      key={option.label}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3",
                        option.checked
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-emerald-100 bg-white",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={option.checked}
                        onChange={(event) => option.onChange(event.target.checked)}
                        className="h-5 w-5 accent-emerald-600"
                      />
                      <span className="text-base font-semibold text-slate-900">
                        {option.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-5">
                <h1 className="font-serif text-3xl font-medium text-slate-900 sm:text-4xl">
                  Profile visibility
                </h1>
                <p className="text-lg text-slate-600">
                  Choose how owners can see you while you look for your next
                  role.
                </p>
                <button
                  type="button"
                  onClick={() => setVisibility("public")}
                  className={cn(
                    "w-full rounded-xl border px-5 py-4 text-left transition-colors",
                    visibility === "public"
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-emerald-100 bg-white hover:bg-emerald-50/40",
                  )}
                >
                  <p className="text-lg font-semibold text-slate-900">Public</p>
                  <p className="mt-1 text-base text-slate-600">
                    Best if you are available now or between roles.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility("private")}
                  className={cn(
                    "w-full rounded-xl border px-5 py-4 text-left transition-colors",
                    visibility === "private"
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-emerald-100 bg-white hover:bg-emerald-50/40",
                  )}
                >
                  <p className="text-lg font-semibold text-slate-900">Private</p>
                  <p className="mt-1 text-base text-slate-600">
                    Best if you are currently working at a motel and looking quietly.
                  </p>
                </button>
                <AnimatePresence initial={false}>
                  {visibility === "private" ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-4 sm:p-5">
                        <p className="text-lg font-semibold text-slate-900">
                          Hide this profile from your current motel
                        </p>
                        <p className="mt-1 text-base text-slate-600">
                          Search the business register. Owners at a motel you
                          hide will not see this profile.
                        </p>
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <input
                            value={abrQuery}
                            onChange={(event) => setAbrQuery(event.target.value)}
                            className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400"
                            placeholder="Motel name or 11-digit ABN"
                          />
                          <button
                            type="button"
                            onClick={() => void searchEmployers()}
                            disabled={abrPending}
                            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 bg-white px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                          >
                            {abrPending ? "Searching" : "Search"}
                          </button>
                        </div>
                        {abrNotice ? (
                          <p className="mt-3 text-base text-slate-600">{abrNotice}</p>
                        ) : null}
                        {abrResults.length > 0 ? (
                          <div className="mt-3 space-y-2">
                            {abrResults.map((match) => (
                              <button
                                key={match.abn}
                                type="button"
                                onClick={() => addBlockedEmployer(match)}
                                className="w-full rounded-xl border border-emerald-100 bg-white px-4 py-3 text-left hover:bg-emerald-50"
                              >
                                <p className="text-base font-semibold text-slate-900">
                                  {match.motel_name}
                                </p>
                                <p className="text-base text-slate-600">
                                  ABN {formatAbn(match.abn)}
                                </p>
                              </button>
                            ))}
                          </div>
                        ) : null}
                        {blockedEmployers.length > 0 ? (
                          <div className="mt-4 space-y-2">
                            {blockedEmployers.map((employer) => (
                              <div
                                key={employer.abn}
                                className="flex items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white px-4 py-3"
                              >
                                <div>
                                  <p className="text-base font-semibold text-slate-900">
                                    {employer.motel_name}
                                  </p>
                                  <p className="text-base text-slate-600">
                                    ABN {formatAbn(employer.abn)}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBlockedEmployers((current) =>
                                      current.filter(
                                        (item) => item.abn !== employer.abn,
                                      ),
                                    )
                                  }
                                  className="text-sm font-semibold text-slate-500 hover:text-red-600"
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-5">
                <h1 className="font-serif text-3xl font-medium text-slate-900 sm:text-4xl">
                  Roles you want
                </h1>
                <p className="text-lg text-slate-600">
                  Select every option you are open to.
                </p>
                {[
                  {
                    label: "Permanent Management",
                    checked: seekingPermanent,
                    onChange: setSeekingPermanent,
                  },
                  {
                    label: "Couple Management",
                    checked: seekingCouple,
                    onChange: setSeekingCouple,
                  },
                  {
                    label: "Relief Management",
                    checked: seekingRelief,
                    onChange: setSeekingRelief,
                  },
                ].map((option) => (
                  <label
                    key={option.label}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-5 py-4",
                      option.checked
                        ? "border-emerald-500 bg-emerald-50"
                        : "border-emerald-100 bg-white",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={option.checked}
                      onChange={(event) => option.onChange(event.target.checked)}
                      className="h-5 w-5 accent-emerald-600"
                    />
                    <span className="text-lg font-semibold text-slate-900">
                      {option.label}
                    </span>
                  </label>
                ))}
                <AnimatePresence initial={false}>
                  {seekingCouple ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <label className="block text-left">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          Partner full name (optional)
                        </span>
                        <input
                          value={partnerName}
                          onChange={(event) => setPartnerName(event.target.value)}
                          className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
                          placeholder="Jordan Morgan"
                        />
                      </label>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
                <RecruitmentPrefs value={recruitment} onChange={setRecruitment} />
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-5">
                <div>
                  <h1 className="font-serif text-3xl font-medium text-slate-900 sm:text-4xl">
                    Work experience
                  </h1>
                  <p className="mt-2 text-lg text-slate-600">
                    Add each motel you have managed. You can include as many
                    properties as you need.
                  </p>
                </div>

                {experiences.map((entry, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-4 sm:p-5"
                  >
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <p className="text-base font-semibold text-emerald-800">
                        Property {index + 1}
                      </p>
                      {experiences.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeExperience(index)}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                          Remove
                        </button>
                      ) : null}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-left sm:col-span-2">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          Motel Name
                        </span>
                        <input
                          value={entry.motel_name}
                          onChange={(event) =>
                            updateExperience(
                              index,
                              "motel_name",
                              event.target.value,
                            )
                          }
                          className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400"
                          placeholder="Pacific Coast Motel"
                        />
                      </label>

                      <label className="block text-left sm:col-span-2">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          Role
                        </span>
                        <select
                          value={entry.role}
                          onChange={(event) =>
                            updateExperience(index, "role", event.target.value)
                          }
                          className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400"
                        >
                          {ROLE_OPTIONS.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-left">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          Number of Rooms
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={entry.rooms}
                          onChange={(event) =>
                            updateExperience(index, "rooms", event.target.value)
                          }
                          className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400"
                          placeholder="40"
                        />
                      </label>

                      <label className="block text-left">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          Years
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={entry.duration_years}
                          onChange={(event) =>
                            updateExperience(
                              index,
                              "duration_years",
                              event.target.value,
                            )
                          }
                          className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400"
                          placeholder="2"
                        />
                      </label>
                      <label className="block text-left">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          Months
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={11}
                          value={entry.duration_months}
                          onChange={(event) =>
                            updateExperience(
                              index,
                              "duration_months",
                              event.target.value,
                            )
                          }
                          className="min-h-12 w-full rounded-xl border border-emerald-100 bg-white px-4 text-lg outline-none focus:border-emerald-400"
                          placeholder="6"
                        />
                      </label>

                      <div className="text-left sm:col-span-2">
                        <span className="mb-2 block text-base font-semibold text-slate-800">
                          F&amp;B (Y/N)
                        </span>
                        <div className="flex gap-2">
                          {(["Y", "N"] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() =>
                                updateExperience(
                                  index,
                                  "food_and_beverage",
                                  option,
                                )
                              }
                              className={cn(
                                "min-h-12 min-w-16 rounded-xl px-4 text-lg font-semibold transition-colors",
                                entry.food_and_beverage === option
                                  ? "bg-emerald-800 text-white"
                                  : "border border-emerald-100 bg-white text-slate-700 hover:bg-emerald-50",
                              )}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addExperience}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-white px-4 py-3 text-lg font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  <Plus className="h-5 w-5" />
                  Add another property
                </button>
              </div>
            ) : null}

            {step === 5 ? (
              <div className="space-y-5">
                <h1 className="font-serif text-3xl font-medium text-slate-900 sm:text-4xl">
                  Booking software
                </h1>
                <p className="text-lg text-slate-600">
                  Select every booking system you know. This helps match you
                  with the right motel.
                </p>
                <div className="flex flex-wrap gap-2">
                  {pmsChoices.map((system) => {
                    const active = pmsSystems.includes(system);
                    return (
                      <button
                        key={system}
                        type="button"
                        onClick={() => togglePms(system)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-base font-semibold transition-colors",
                          active
                            ? "bg-emerald-800 text-white"
                            : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                        )}
                      >
                        {active ? <Check className="h-4 w-4" /> : null}
                        {system}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="mt-5 text-base text-red-600">{error}</p>
            ) : null}

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={goBack}
                  disabled={isPending}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                >
                  <ArrowLeft className="h-5 w-5" />
                  Back
                </button>
              ) : (
                <span />
              )}

              {step < TOTAL_STEPS ? (
                <button
                  key="continue"
                  type="button"
                  disabled={isPending}
                  onClick={(event) => {
                    event.preventDefault();
                    goNext();
                  }}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      Saving
                      <LoaderCircle className="h-5 w-5 animate-spin" />
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight className="h-5 w-5" />
                    </>
                  )}
                </button>
              ) : (
                <button
                  key="save"
                  type="submit"
                  disabled={isPending}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      Saving profile
                      <LoaderCircle className="h-5 w-5 animate-spin" />
                    </>
                  ) : (
                    <>
                      {initialProfile ? "Save profile" : "Finish profile"}
                      <Check className="h-5 w-5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
