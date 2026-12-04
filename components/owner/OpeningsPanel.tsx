"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { closeOwnerOpening, postOwnerOpening } from "@/app/actions/openings";
import { PropertyDetailsFields } from "@/components/owner/PropertyDetailsFields";
import { openingRoleLabel } from "@/lib/opening-match";
import {
  CLEANING_EXPECTATIONS,
  COMPUTER_SKILLS,
  DEFAULT_PROPERTY,
  MARKETING_SKILLS,
  TEAM_PREFERENCES,
  cleaningLabel,
  teamLabel,
  type PayStructure,
  type PlacementCategory,
  type PropertyDefaults,
  type SalaryScope,
  type TeamPreference,
} from "@/lib/recruitment";
import type { OwnerOpening } from "@/lib/types";
import { cn } from "@/lib/utils";

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400";

function SkillNeeds({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div>
      <p className="mb-3 text-base font-semibold text-slate-800">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((item) => {
          const on = selected.includes(item);
          return (
            <button
              key={item}
              type="button"
              onClick={() =>
                onChange(
                  on
                    ? selected.filter((value) => value !== item)
                    : [...selected, item],
                )
              }
              className={cn(
                "rounded-full px-4 py-2 text-base font-semibold",
                on
                  ? "bg-emerald-800 text-white"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
              )}
            >
              {item}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Pills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div>
      <p className="mb-3 text-base font-semibold text-slate-800">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full px-4 py-2 text-base font-semibold",
              value === option.value
                ? "bg-emerald-800 text-white"
                : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function OpeningsPanel({
  initial,
  needsMotel = false,
  propertyDefaults = DEFAULT_PROPERTY,
  approvedSoftware = [],
}: {
  initial: OwnerOpening[];
  needsMotel?: boolean;
  propertyDefaults?: PropertyDefaults;
  approvedSoftware?: string[];
}) {
  const [openings, setOpenings] = useState(initial);
  const [askMotel, setAskMotel] = useState(needsMotel);
  const [motelName, setMotelName] = useState("");
  const [abn, setAbn] = useState("");
  const [placement, setPlacement] = useState<PlacementCategory>("permanent");
  const [team, setTeam] = useState<TeamPreference>("no_preference");
  const [property, setProperty] = useState<PropertyDefaults>(propertyDefaults);
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [openToFirstRole, setOpenToFirstRole] = useState(true);
  const [pay, setPay] = useState<PayStructure>("salary_super_package");
  const [dailyMin, setDailyMin] = useState("");
  const [dailyMax, setDailyMax] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [timeOff, setTimeOff] = useState(true);
  const [rosterNotes, setRosterNotes] = useState("");
  const [hideName, setHideName] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [datesFlexible, setDatesFlexible] = useState(false);
  const [immediateStart, setImmediateStart] = useState(false);
  const [trainPms, setTrainPms] = useState(true);
  const [salaryScope, setSalaryScope] = useState<SalaryScope>("combined_couple");
  const [computerRequired, setComputerRequired] = useState<string[]>([]);
  const [marketingRequired, setMarketingRequired] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const relief = placement === "relief";
  const dailyPay = relief || pay === "abn_daily";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const result = await postOwnerOpening({
        placementCategory: placement,
        teamPreference: team,
        location,
        bookingSystem: property.primaryPms || "Any",
        summary,
        openToFirstRole,
        property,
        payStructure: relief ? "abn_daily" : pay,
        dailyRateMin: dailyPay ? dailyMin : "",
        dailyRateMax: dailyPay ? dailyMax : "",
        salaryMin: dailyPay ? "" : salaryMin,
        salaryMax: dailyPay ? "" : salaryMax,
        designatedTimeOff: timeOff,
        rosterNotes,
        hideMotelName: hideName,
        startDate: relief || !immediateStart ? startDate : "",
        endDate: relief ? endDate : "",
        datesFlexible: relief && datesFlexible,
        immediateStart: !relief && immediateStart,
        willingToTrainPms: trainPms,
        salaryScope,
        computerRequired,
        marketingRequired,
        ...(askMotel ? { motelName, abn } : {}),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setOpenings((current) => [result.data.opening, ...current]);
      setAskMotel(false);
      setSummary("");
      const { emailed, matched } = result.data;
      if (emailed > 0) {
        setNotice(
          emailed === 1
            ? "Role posted. We emailed 1 Verified manager who matches."
            : `Role posted. We emailed ${emailed} Verified managers who match.`,
        );
      } else if (matched > 0) {
        setNotice("Role posted, but the emails could not be sent.");
      } else {
        setNotice(
          "Role posted. No Verified managers are ready for this location, role, and booking software yet.",
        );
      }
    });
  }

  async function closeRole(id: string) {
    setError(null);
    setClosingId(id);
    const result = await closeOwnerOpening(id);
    setClosingId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpenings((current) =>
      current.map((opening) =>
        opening.id === id ? { ...opening, status: "closed" } : opening,
      ),
    );
  }

  return (
    <div className="space-y-10">
      <form onSubmit={handleSubmit} className="space-y-5">
        {askMotel ? (
          <div className="space-y-5 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
            <p className="text-base text-slate-700">
              Add the motel name and 11-digit ABN before this role can be
              posted. We use the ABN so managers who have asked not to be
              shown to your motel stay hidden.
            </p>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Motel name
              </span>
              <input
                value={motelName}
                onChange={(event) => setMotelName(event.target.value)}
                className={fieldClass}
                placeholder="Motel name"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                11-digit ABN
              </span>
              <input
                value={abn}
                onChange={(event) => setAbn(event.target.value)}
                inputMode="numeric"
                className={fieldClass}
                placeholder="00 000 000 000"
              />
            </label>
          </div>
        ) : null}

        <Pills
          label="Role"
          value={placement}
          options={[
            { value: "relief", label: "Relief Manager" },
            { value: "permanent", label: "Permanent Management" },
          ]}
          onChange={(next) => {
            setPlacement(next);
            setTrainPms(next !== "relief");
          }}
        />

        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">
            Town or region
          </span>
          <input
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            className={fieldClass}
            placeholder="Cairns, or Bruce Highway"
          />
        </label>

        <label className="flex items-start gap-3 text-base text-slate-800">
          <input
            type="checkbox"
            checked={hideName}
            onChange={(event) => setHideName(event.target.checked)}
            className="mt-1 accent-emerald-600"
          />
          Keep motel name private until we connect
        </label>

        <Pills
          label="Who you want"
          value={team}
          options={TEAM_PREFERENCES.map((item) => ({
            value: item,
            label: teamLabel(item),
          }))}
          onChange={setTeam}
        />

        {relief ? (
          <div className="space-y-5">
            <p className="text-base text-slate-600">
              Relief managers work under an ABN.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-base font-semibold text-slate-800">
                  Start date
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-base font-semibold text-slate-800">
                  End date
                </span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className={fieldClass}
                />
              </label>
            </div>
            <label className="flex items-start gap-3 text-base text-slate-800">
              <input
                type="checkbox"
                checked={datesFlexible}
                onChange={(event) => setDatesFlexible(event.target.checked)}
                className="mt-1 accent-emerald-600"
              />
              Dates flexible
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-base font-semibold text-slate-800">
                  Daily rate from
                </span>
                <input
                  value={dailyMin}
                  onChange={(event) => setDailyMin(event.target.value)}
                  inputMode="numeric"
                  placeholder="450"
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-base font-semibold text-slate-800">
                  Daily rate to
                </span>
                <input
                  value={dailyMax}
                  onChange={(event) => setDailyMax(event.target.value)}
                  inputMode="numeric"
                  placeholder="550"
                  className={fieldClass}
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Notes on days off
              </span>
              <textarea
                value={rosterNotes}
                onChange={(event) => setRosterNotes(event.target.value)}
                rows={3}
                className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400"
                placeholder="One weekend off each fortnight."
              />
            </label>
          </div>
        ) : (
          <div className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Start date
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                disabled={immediateStart}
                className={fieldClass}
              />
            </label>
            <label className="flex items-start gap-3 text-base text-slate-800">
              <input
                type="checkbox"
                checked={immediateStart}
                onChange={(event) => setImmediateStart(event.target.checked)}
                className="mt-1 accent-emerald-600"
              />
              Immediate start
            </label>
            <Pills
              label="Designated time off"
              value={timeOff ? "yes" : "no"}
              options={[
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
              ]}
              onChange={(value) => setTimeOff(value === "yes")}
            />
            {timeOff ? (
              <label className="block">
                <span className="mb-2 block text-base font-semibold text-slate-800">
                  Roster
                </span>
                <textarea
                  value={rosterNotes}
                  onChange={(event) => setRosterNotes(event.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400"
                  placeholder="5 days on, 2 days off. One weekend a month."
                />
              </label>
            ) : null}
            <Pills
              label="Cleaning expectation"
              value={property.cleaning}
              options={CLEANING_EXPECTATIONS.map((item) => ({
                value: item,
                label: cleaningLabel(item),
              }))}
              onChange={(cleaning) => setProperty({ ...property, cleaning })}
            />
            <Pills
              label="Pay"
              value={pay}
              options={[
                {
                  value: "salary_super_package",
                  label: "Salary + Super (incl. accommodation & bills)",
                },
                { value: "abn_daily", label: "ABN & Daily Rate" },
              ]}
              onChange={setPay}
            />
            {pay === "abn_daily" ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Tip: Permanent ABN engagements normally require an independent
                  corporate management entity (Pty Ltd) rather than individual
                  sole-trader payroll.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-base font-semibold text-slate-800">
                      Daily rate from
                    </span>
                    <input
                      value={dailyMin}
                      onChange={(event) => setDailyMin(event.target.value)}
                      inputMode="numeric"
                      className={fieldClass}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-base font-semibold text-slate-800">
                      Daily rate to
                    </span>
                    <input
                      value={dailyMax}
                      onChange={(event) => setDailyMax(event.target.value)}
                      inputMode="numeric"
                      className={fieldClass}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {team !== "individual" ? (
                  <Pills
                    label="Salary package"
                    value={salaryScope}
                    options={[
                      {
                        value: "combined_couple",
                        label: "Combined couple package",
                      },
                      { value: "single", label: "Per person / Single salary" },
                    ]}
                    onChange={setSalaryScope}
                  />
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-base font-semibold text-slate-800">
                      Salary from
                    </span>
                    <input
                      value={salaryMin}
                      onChange={(event) => setSalaryMin(event.target.value)}
                      inputMode="numeric"
                      placeholder="80000"
                      className={fieldClass}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-base font-semibold text-slate-800">
                      Salary to
                    </span>
                    <input
                      value={salaryMax}
                      onChange={(event) => setSalaryMax(event.target.value)}
                      inputMode="numeric"
                      placeholder="95000"
                      className={fieldClass}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        <details className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
          <summary className="cursor-pointer text-base font-semibold text-slate-800">
            Property & Residence Details
          </summary>
          <p className="mt-2 text-base text-slate-600">
            Started from your saved motel details. Change anything that is
            different for this role.
          </p>
          <div className="mt-5">
            <PropertyDetailsFields
              value={property}
              onChange={setProperty}
              approvedSoftware={approvedSoftware}
              trainOnSoftware={{ checked: trainPms, onChange: setTrainPms }}
            />
          </div>
        </details>

        <SkillNeeds
          label="Computer"
          options={COMPUTER_SKILLS}
          selected={computerRequired}
          onChange={setComputerRequired}
        />
        <SkillNeeds
          label="Marketing"
          options={MARKETING_SKILLS}
          selected={marketingRequired}
          onChange={setMarketingRequired}
        />

        <label className="flex items-start gap-3 text-base text-slate-800">
          <input
            type="checkbox"
            checked={openToFirstRole}
            onChange={(event) => setOpenToFirstRole(event.target.checked)}
            className="mt-1 accent-emerald-600"
          />
          Open to first-time managers
        </label>

        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">
            About the role
          </span>
          <textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            rows={4}
            className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400"
            placeholder="24 rooms, start in March, quiet highway town."
          />
        </label>

        {error ? <p className="text-base text-red-600">{error}</p> : null}
        {notice ? (
          <p className="rounded-xl bg-emerald-100 px-4 py-3 text-base font-semibold text-emerald-900">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {isPending ? (
            <>
              Posting
              <LoaderCircle className="h-5 w-5 animate-spin" />
            </>
          ) : (
            "Post role"
          )}
        </button>
      </form>

      <div className="border-t border-emerald-100 pt-6">
        <h2 className="text-xl font-semibold text-slate-900">Posted roles</h2>
        <ul className="mt-4 space-y-3">
          {openings.length === 0 ? (
            <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
              No roles posted yet.
            </li>
          ) : (
            openings.map((opening) => (
              <li
                key={opening.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <p className="text-lg font-semibold text-slate-900">
                    {openingRoleLabel(opening.roleType)} · {opening.location}
                  </p>
                  <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    {opening.status === "open" ? "Open" : "Closed"}
                  </span>
                </div>
                <p className="mt-1 text-base text-slate-600">
                  {opening.motelName}
                  {opening.hideMotelName
                    ? " · Name stays private until you connect"
                    : ""}
                  {opening.bookingSystem
                    ? ` · ${opening.bookingSystem}`
                    : " · Any booking software"}
                  {opening.liveIn ? " · Live-in" : ""}
                  {opening.openToFirstRole ? "" : " · Experienced managers"}
                </p>
                <p className="mt-2 text-base text-slate-700">{opening.summary}</p>
                <p className="mt-2 text-sm text-slate-500">
                  {opening.emailedCount === 1
                    ? "Emailed 1 manager"
                    : `Emailed ${opening.emailedCount} managers`}
                </p>
                {opening.status === "open" ? (
                  <button
                    type="button"
                    disabled={closingId === opening.id}
                    onClick={() => void closeRole(opening.id)}
                    className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                  >
                    {closingId === opening.id ? "Closing" : "Close this role"}
                  </button>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
