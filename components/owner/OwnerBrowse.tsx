"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Lock, MapPin } from "lucide-react";
import { startPlacementCheckout } from "@/app/actions/stripe-checkout";
import { requestUnmask } from "@/app/actions/unmask";
import { AuditTrail } from "@/components/owner/AuditTrail";
import { CapabilityBenchmarks } from "@/components/owner/CapabilityBenchmarks";
import { InterviewRoom } from "@/components/owner/InterviewRoom";
import { OwnerHeader } from "@/components/owner/OwnerHeader";
import { TownFilter } from "@/components/owner/TownFilter";
import { FirstRoleBadge } from "@/components/shared/FirstRoleBadge";
import { GuestPointBadge } from "@/components/shared/GuestPointBadge";
import { quietPillClass } from "@/components/shared/ProfileResume";
import { VettingBadge } from "@/components/shared/VettingBadge";
import { totalExperienceYears } from "@/lib/experience-years";
import { AU_STATES } from "@/lib/opening-match";
import {
  experienceYearsLabel,
  largestPropertyLabel,
  profileInitials,
  trustProofLabel,
  visibleTags,
} from "@/lib/profile-display";
import {
  MANAGER_CHANNEL_OPTIONS,
  PMS_OPTIONS,
} from "@/lib/recruitment";
import type { OwnerManagerCard, UnmaskStatus, VettingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type TrustFilter = "all" | VettingStatus;
type RoleFilter = "all" | "permanent" | "relief";
type WhoFilter = "any" | "couple" | "single";

const ROLES = ["Permanent", "Relief", "Couple"] as const;
const ANY = "any";

function namedOptions(preset: readonly string[], used: string[]) {
  const seen = new Set<string>();
  const options = [{ id: ANY, label: "Any" }];
  for (const item of [...preset, ...used]) {
    const label = item.trim();
    const key = label.toLowerCase();
    if (!label || key === "other" || seen.has(key)) continue;
    seen.add(key);
    options.push({ id: label, label });
  }
  return options;
}

function knows(list: string[], chosen: string) {
  const needle = chosen.trim().toLowerCase();
  return list.some((item) => item.trim().toLowerCase() === needle);
}

function coversTown(manager: OwnerManagerCard, town: string) {
  const needle = town.trim().toLowerCase();
  if (!needle) return true;
  if (manager.openAustraliaWide) return true;
  return [manager.location, ...manager.preferredPlaces].some((place) =>
    place.toLowerCase().includes(needle),
  );
}

function coversLocation(manager: OwnerManagerCard, state: string) {
  if (manager.openAustraliaWide) return true;
  if (
    manager.preferredStates.some(
      (item) => item.trim().toUpperCase() === state,
    )
  ) {
    return true;
  }
  return new RegExp(`\\b${state}\\b`, "i").test(manager.location);
}

function FilterChoice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
        {label}
      </legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((item) => {
          const on = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(item.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-semibold",
                on
                  ? "bg-emerald-800 text-white"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function OwnerBrowse({
  ownerEmail,
  managers,
}: {
  ownerEmail: string;
  managers: OwnerManagerCard[];
}) {
  const router = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [location, setLocation] = useState(ANY);
  const [town, setTown] = useState("");
  const [pms, setPms] = useState(ANY);
  const [channel, setChannel] = useState(ANY);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [who, setWho] = useState<WhoFilter>("any");
  const [trust, setTrust] = useState<TrustFilter>("unvetted");
  const [firstRoleOnly, setFirstRoleOnly] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, UnmaskStatus>>({});
  const [roleFor, setRoleFor] = useState<string | null>(null);
  const [role, setRole] = useState<(typeof ROLES)[number]>("Permanent");
  const [interviewFor, setInterviewFor] = useState<string | null>(null);
  const [auditFor, setAuditFor] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pmsOptions = useMemo(
    () =>
      namedOptions(
        PMS_OPTIONS.filter((item) => item !== "Other"),
        managers.flatMap((manager) => manager.pms_systems),
      ),
    [managers],
  );
  const channelOptions = useMemo(
    () =>
      namedOptions(
        MANAGER_CHANNEL_OPTIONS.filter((item) => item !== "Other"),
        managers.flatMap((manager) => manager.channelManagers),
      ),
    [managers],
  );

  const filtered = useMemo(() => {
    return managers.filter((manager) => {
      if (location !== ANY && !coversLocation(manager, location)) return false;
      if (town && !coversTown(manager, town)) return false;
      if (pms !== ANY && !knows(manager.pms_systems, pms)) return false;
      if (channel !== ANY && !knows(manager.channelManagers, channel)) return false;
      if (roleFilter === "permanent" && !manager.seeking_permanent) return false;
      if (roleFilter === "relief" && !manager.seeking_relief) return false;
      if (who === "couple" && !manager.seeking_couple) return false;
      if (who === "single" && manager.seeking_couple) return false;
      if (trust !== "all" && manager.vettingStatus !== trust) return false;
      if (firstRoleOnly && !manager.firstRole) return false;
      return true;
    });
  }, [channel, firstRoleOnly, location, managers, pms, roleFilter, town, trust, who]);

  function clearFilters() {
    setLocation(ANY);
    setTown("");
    setPms(ANY);
    setChannel(ANY);
    setRoleFilter("all");
    setWho("any");
    setTrust("all");
    setFirstRoleOnly(false);
  }

  function statusFor(manager: OwnerManagerCard) {
    return statuses[manager.id] ?? manager.unmaskStatus;
  }

  async function sendRequest(managerId: string) {
    setError(null);
    setBusyId(managerId);
    const result = await requestUnmask({ managerId, roleOffered: role });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setStatuses((current) => ({ ...current, [managerId]: result.data.status }));
    setRoleFor(null);
  }

  async function confirmHire(managerId: string) {
    setError(null);
    setBusyId(managerId);
    const result = await startPlacementCheckout(managerId);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.mode === "checkout") {
      window.location.href = result.url;
      return;
    }
    router.push("/motel-owner/placements");
  }

  const auditManager = managers.find((manager) => manager.id === auditFor);

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-7xl">
        <OwnerHeader email={ownerEmail} eyebrow="Owner browse" />

        <div className="mt-10 lg:flex lg:items-start lg:gap-6">
          <div className="lg:sticky lg:top-6 lg:w-72 lg:shrink-0">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              className="mb-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-800 px-4 text-base font-semibold text-white lg:hidden"
            >
              {filtersOpen
                ? "Hide filters"
                : `Filters · ${filtered.length} ${filtered.length === 1 ? "manager" : "managers"}`}
            </button>
            <div
              className={cn(
                "rounded-2xl border border-emerald-100 bg-white p-5 shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)]",
                filtersOpen ? "block" : "hidden lg:block",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-medium text-slate-900">
                  Filters
                </h2>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-sm font-semibold text-emerald-800 hover:underline"
                >
                  Clear all
                </button>
              </div>
              <div className="mt-5 space-y-5">
                <FilterChoice
                  label="Location"
                  value={location}
                  options={[
                    { id: ANY, label: "Any" },
                    ...AU_STATES.map((state) => ({ id: state, label: state })),
                  ]}
                  onChange={setLocation}
                />
                <TownFilter
                  value={town}
                  onChange={setTown}
                  extraPlaces={managers.flatMap((manager) => [
                    manager.location,
                    ...manager.preferredPlaces,
                  ])}
                />
                <FilterChoice
                  label="PMS"
                  value={pms}
                  options={pmsOptions}
                  onChange={setPms}
                />
                <FilterChoice
                  label="Channel manager"
                  value={channel}
                  options={channelOptions}
                  onChange={setChannel}
                />
                <FilterChoice
                  label="Role"
                  value={roleFilter}
                  options={[
                    { id: "all", label: "Any" },
                    { id: "permanent", label: "Permanent" },
                    { id: "relief", label: "Relief" },
                  ]}
                  onChange={(id) => setRoleFilter(id as RoleFilter)}
                />
                <FilterChoice
                  label="Who works"
                  value={who}
                  options={[
                    { id: "any", label: "Any" },
                    { id: "couple", label: "Couple" },
                    { id: "single", label: "Single" },
                  ]}
                  onChange={(id) => setWho(id as WhoFilter)}
                />
                <FilterChoice
                  label="Profile"
                  value={trust}
                  options={[
                    { id: "unvetted", label: "New profile" },
                    { id: "vetted", label: "Verified" },
                    { id: "all", label: "Any" },
                  ]}
                  onChange={(id) => setTrust(id as TrustFilter)}
                />
                <fieldset>
                  <legend className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
                    Also
                  </legend>
                  <div className="mt-2">
                    <button
                      type="button"
                      aria-pressed={firstRoleOnly}
                      onClick={() => setFirstRoleOnly((on) => !on)}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm font-semibold",
                        firstRoleOnly
                          ? "bg-emerald-800 text-white"
                          : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                      )}
                    >
                      First role
                    </button>
                  </div>
                </fieldset>
              </div>
            </div>
          </div>

          <div className="mt-6 min-w-0 flex-1 lg:mt-0">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Review managers
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-600">
            Choose a state or a town such as Brisbane, one PMS, and one channel manager. New profiles
            are free to browse. Verified managers have a finished profile, the
            Motel Capability test, and a confirmed reference.
          </p>
          <p className="mt-4 text-base text-slate-600">
            <span className="font-semibold text-slate-900">
              {filtered.length}{" "}
              {filtered.length === 1 ? "manager matches" : "managers match"}
            </span>
          </p>

          {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}

          <ul className="mt-8 space-y-4">
            {filtered.length === 0 ? (
              <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
                No managers match these filters. Clear one and try again.
              </li>
            ) : (
              filtered.map((manager) => {
                const roles = [
                  manager.seeking_permanent ? "Permanent" : null,
                  manager.seeking_couple ? "Couple" : null,
                  manager.seeking_relief ? "Relief" : null,
                ].filter((role): role is string => Boolean(role));
                const software = visibleTags(manager.pms_systems);
                const years = totalExperienceYears(
                  manager.experience_entries.map((entry) => entry.duration),
                );
                const largest = Math.max(
                  0,
                  ...manager.experience_entries.map((entry) => entry.rooms || 0),
                );
                const isVetted = manager.vettingStatus === "vetted";
                const unmask = statusFor(manager);
                const pending = unmask === "pending";

                return (
                  <li
                    key={manager.id}
                    className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)]"
                  >
                    <div className="p-5 sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-4">
                        {manager.avatarUrl ? (
                          <img
                            src={manager.avatarUrl}
                            alt=""
                            className="h-[76px] w-[76px] shrink-0 rounded-full object-cover ring-2 ring-emerald-900/10"
                          />
                        ) : (
                          <span className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-emerald-800 font-serif text-2xl font-medium text-amber-100 ring-2 ring-emerald-900/10">
                            {profileInitials(manager.full_name)}
                          </span>
                        )}
                        <div>
                          <h2 className="font-serif text-3xl font-medium text-slate-900">
                            {manager.full_name}
                          </h2>
                          <p className="mt-1 inline-flex items-center gap-1.5 text-base text-slate-600">
                            <MapPin className="h-4 w-4 text-emerald-800" />
                            {manager.location}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <VettingBadge status={manager.vettingStatus} />
                            {manager.guestpointBadge ? <GuestPointBadge /> : null}
                            {manager.firstRole ? <FirstRoleBadge /> : null}
                          </div>
                        </div>
                      </div>
                      <p
                        className={cn(
                          "w-fit rounded-full px-3 py-1 text-sm font-semibold",
                          isVetted
                            ? "bg-slate-900 text-white"
                            : "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200",
                        )}
                      >
                        {isVetted ? "Verified profile" : "Free to review"}
                      </p>
                    </div>

                    <div className="mt-5 grid border-t border-emerald-950/10 sm:grid-cols-3 sm:divide-x sm:divide-emerald-950/10">
                      <div className="py-3 sm:px-4 sm:first:pl-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
                          Total experience
                        </p>
                        <p className="mt-1 font-serif text-lg text-slate-900">
                          {experienceYearsLabel(years)}
                        </p>
                      </div>
                      <div className="py-3 sm:px-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
                          Largest property
                        </p>
                        <p className="mt-1 font-serif text-lg text-slate-900">
                          {largestPropertyLabel(largest)}
                        </p>
                      </div>
                      <div className="py-3 sm:px-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
                          Trust proof
                        </p>
                        <p className="mt-1 font-serif text-lg text-slate-900">
                          {trustProofLabel({
                            confirmedReferences: manager.confirmedReferences,
                            introReady: manager.interviewResponseCount > 0,
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 border-t border-emerald-950/10 pt-4">
                      <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-emerald-700">
                        Open to
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {roles.length > 0 ? (
                          roles.map((role) => (
                            <span key={role} className={quietPillClass}>
                              {role}
                            </span>
                          ))
                        ) : (
                          <p className="text-base text-slate-500">Not set</p>
                        )}
                      </div>
                      {software.length > 0 ? (
                        <div className="mt-4">
                          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-emerald-700">
                            Booking software
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {software.map((item) => (
                              <span key={item} className={quietPillClass}>
                                {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                    <CapabilityBenchmarks items={manager.benchmarks ?? []} />

                    {manager.experience_entries.length > 0 ? (
                      <div className="mt-5">
                        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
                          Experience
                        </p>
                        <ul className="mt-3 space-y-3">
                          {manager.experience_entries.slice(0, 2).map((entry, index) => (
                            <li
                              key={`${manager.id}-${index}`}
                              className="flex flex-col gap-2 rounded-xl border border-emerald-900/10 bg-emerald-50/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div>
                                <p className="text-lg font-semibold text-slate-900">
                                  {entry.motel_name || "Property name hidden"}
                                </p>
                                <p className="text-base text-slate-600">{entry.role}</p>
                              </div>
                              <span className={quietPillClass}>
                                {entry.rooms} rooms · {entry.duration}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div className="mt-5 flex flex-wrap gap-2">
                      {manager.interviewResponseCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => setInterviewFor(manager.id)}
                          className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200"
                        >
                          Watch intro video
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setAuditFor(manager.id)}
                        className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200"
                      >
                        See their checks
                      </button>
                    </div>

                    </div>
                    <div className="border-t border-emerald-950/10 bg-emerald-950/[0.03] px-5 py-4 sm:px-6">
                      {manager.contactUnlocked ? (
                        <div>
                          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
                            {isVetted ? "Unlocked contact" : "Free contact review"}
                          </p>
                          {manager.email ? (
                            <p className="mt-1 text-base text-slate-800">{manager.email}</p>
                          ) : null}
                          {manager.phone ? (
                            <p className="mt-1 text-base text-slate-800">{manager.phone}</p>
                          ) : null}
                          <button
                            type="button"
                            disabled={busyId === manager.id}
                            onClick={() => void confirmHire(manager.id)}
                            className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {busyId === manager.id ? (
                              <>
                                Starting
                                <LoaderCircle className="h-4 w-4 animate-spin" />
                              </>
                            ) : (
                              "Confirm hire"
                            )}
                          </button>
                        </div>
                      ) : (
                        <div>
                          <p className="inline-flex items-center gap-2 text-base font-semibold text-slate-700">
                            <Lock className="h-4 w-4" />
                            Contact stays hidden until an approved request.
                          </p>
                          {pending ? (
                            <p className="mt-3 text-base font-semibold text-emerald-800">
                              Unlock Pending
                            </p>
                          ) : roleFor === manager.id ? (
                            <form
                              className="mt-4 flex flex-wrap items-center gap-2"
                              onSubmit={(event) => {
                                event.preventDefault();
                                void sendRequest(manager.id);
                              }}
                            >
                              <label className="sr-only" htmlFor={`role-${manager.id}`}>
                                Role offered
                              </label>
                              <select
                                id={`role-${manager.id}`}
                                value={role}
                                onChange={(event) =>
                                  setRole(event.target.value as (typeof ROLES)[number])
                                }
                                className="min-h-12 rounded-xl border border-emerald-100 bg-white px-3 text-base"
                              >
                                {ROLES.map((item) => (
                                  <option key={item} value={item}>
                                    {item}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="submit"
                                disabled={busyId === manager.id}
                                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                              >
                                {busyId === manager.id ? "Sending" : "Send request"}
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRoleFor(manager.id)}
                              className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                            >
                              Request unlock
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
          </div>
        </div>
      </div>

      {interviewFor ? (
        <InterviewRoom
          managerId={interviewFor}
          unlockPending={
            (statuses[interviewFor] ??
              managers.find((manager) => manager.id === interviewFor)?.unmaskStatus) ===
            "pending"
          }
          onClose={() => setInterviewFor(null)}
          onRequestUnlock={() => {
            setRoleFor(interviewFor);
            setInterviewFor(null);
          }}
        />
      ) : null}
      {auditFor && auditManager ? (
        <AuditTrail
          managerId={auditFor}
          managerName={auditManager.full_name}
          onClose={() => setAuditFor(null)}
        />
      ) : null}
    </section>
  );
}
