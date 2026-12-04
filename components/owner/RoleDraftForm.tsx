"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { lookupAustralianBusiness } from "@/app/actions/abr";
import { PropertyDetailsFields } from "@/components/owner/PropertyDetailsFields";
import { formatAbn } from "@/lib/abr";
import { AU_STATES } from "@/lib/opening-match";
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
import type { ConciergeDraftInput } from "@/app/actions/concierge";
import { cn } from "@/lib/utils";

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400";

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

export type RoleDraftValues = ConciergeDraftInput;

export function RoleDraftForm({
  initial,
  showClient = true,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<RoleDraftValues>;
  showClient?: boolean;
  submitLabel: string;
  onSubmit: (values: RoleDraftValues) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const [clientName, setClientName] = useState(initial?.clientName ?? "");
  const [clientEmail, setClientEmail] = useState(initial?.clientEmail ?? "");
  const [clientPhone, setClientPhone] = useState(initial?.clientPhone ?? "");
  const [motelName, setMotelName] = useState(initial?.motelName ?? "");
  const [abn, setAbn] = useState(initial?.abn ?? "");
  const [placement, setPlacement] = useState<PlacementCategory>(
    initial?.placementCategory === "relief" ? "relief" : "permanent",
  );
  const [team, setTeam] = useState<TeamPreference>(
    initial?.teamPreference === "couple" || initial?.teamPreference === "individual"
      ? initial.teamPreference
      : "no_preference",
  );
  const [location, setLocation] = useState(initial?.location ?? "");
  const [state, setState] = useState(initial?.state ?? "");
  const [property, setProperty] = useState<PropertyDefaults>(
    initial?.property ?? DEFAULT_PROPERTY,
  );
  const [hideName, setHideName] = useState(initial?.hideMotelName === true);
  const [openToFirstRole, setOpenToFirstRole] = useState(initial?.openToFirstRole !== false);
  const [pay, setPay] = useState<PayStructure>(
    initial?.payStructure === "abn_daily" ? "abn_daily" : "salary_super_package",
  );
  const [salaryScope, setSalaryScope] = useState<SalaryScope>(
    initial?.salaryScope === "single" ? "single" : "combined_couple",
  );
  const [dailyMin, setDailyMin] = useState(initial?.dailyRateMin ?? "");
  const [dailyMax, setDailyMax] = useState(initial?.dailyRateMax ?? "");
  const [salaryMin, setSalaryMin] = useState(initial?.salaryMin ?? "");
  const [salaryMax, setSalaryMax] = useState(initial?.salaryMax ?? "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [datesFlexible, setDatesFlexible] = useState(initial?.datesFlexible === true);
  const [immediateStart, setImmediateStart] = useState(initial?.immediateStart === true);
  const [trainPms, setTrainPms] = useState(initial?.willingToTrainPms !== false);
  const [timeOff, setTimeOff] = useState(initial?.designatedTimeOff !== false);
  const [rosterNotes, setRosterNotes] = useState(initial?.rosterNotes ?? "");
  const [computerRequired, setComputerRequired] = useState(initial?.computerRequired ?? []);
  const [marketingRequired, setMarketingRequired] = useState(initial?.marketingRequired ?? []);
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [error, setError] = useState<string | null>(null);
  const [abrNote, setAbrNote] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const relief = placement === "relief";

  function lookupAbn() {
    setAbrNote(null);
    setError(null);
    startTransition(async () => {
      const result = await lookupAustralianBusiness(abn);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const match = result.results[0];
      if (match?.name && match.name !== "ABN checksum verified") {
        setMotelName(match.name);
      }
      if (match?.state) setState(match.state.toUpperCase());
      setAbrNote(result.notice ?? (match ? "ABN found." : "No register match yet."));
    });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await onSubmit({
        clientName,
        clientEmail,
        clientPhone,
        motelName,
        abn,
        location,
        state,
        summary,
        placementCategory: placement,
        teamPreference: team,
        payStructure: relief ? "abn_daily" : pay,
        property,
        hideMotelName: hideName,
        openToFirstRole,
        startDate,
        endDate,
        datesFlexible,
        immediateStart,
        willingToTrainPms: trainPms,
        salaryScope,
        dailyRateMin: dailyMin,
        dailyRateMax: dailyMax,
        salaryMin,
        salaryMax,
        designatedTimeOff: timeOff,
        rosterNotes,
        computerRequired,
        marketingRequired,
      });
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {showClient ? (
        <div className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">Client full name</span>
            <input value={clientName} onChange={(event) => setClientName(event.target.value)} className={fieldClass} />
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">Client email</span>
            <input value={clientEmail} onChange={(event) => setClientEmail(event.target.value)} type="email" className={fieldClass} />
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">Client phone (optional)</span>
            <input value={clientPhone} onChange={(event) => setClientPhone(event.target.value)} className={fieldClass} />
          </label>
        </div>
      ) : null}

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">Motel name</span>
        <input value={motelName} onChange={(event) => setMotelName(event.target.value)} className={fieldClass} />
      </label>
      <div>
        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">11-digit ABN</span>
          <input value={abn} onChange={(event) => setAbn(event.target.value)} inputMode="numeric" className={fieldClass} placeholder="00 000 000 000" />
        </label>
        <button type="button" onClick={lookupAbn} className="mt-3 inline-flex min-h-12 items-center rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50">
          Look up ABN
        </button>
        {abn ? <p className="mt-2 text-sm text-slate-500">{formatAbn(abn)}</p> : null}
        {abrNote ? <p className="mt-2 text-sm text-slate-600">{abrNote}</p> : null}
      </div>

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
        <span className="mb-2 block text-base font-semibold text-slate-800">Town or region</span>
        <input value={location} onChange={(event) => setLocation(event.target.value)} className={fieldClass} />
      </label>
      <Pills
        label="State"
        value={state}
        options={AU_STATES.map((item) => ({ value: item, label: item }))}
        onChange={setState}
      />
      <label className="flex items-start gap-3 text-base text-slate-800">
        <input type="checkbox" checked={hideName} onChange={(event) => setHideName(event.target.checked)} className="mt-1 accent-emerald-600" />
        Keep motel name private until we connect
      </label>
      <Pills
        label="Who you want"
        value={team}
        options={TEAM_PREFERENCES.map((item) => ({ value: item, label: teamLabel(item) }))}
        onChange={setTeam}
      />

      {relief ? (
        <div className="space-y-5">
          <p className="text-base text-slate-600">Relief managers work under an ABN.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">Start date</span>
              <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">End date</span>
              <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className={fieldClass} />
            </label>
          </div>
          <label className="flex items-start gap-3 text-base text-slate-800">
            <input type="checkbox" checked={datesFlexible} onChange={(event) => setDatesFlexible(event.target.checked)} className="mt-1 accent-emerald-600" />
            Dates flexible
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">Daily rate from</span>
              <input value={dailyMin} onChange={(event) => setDailyMin(event.target.value)} inputMode="numeric" className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">Daily rate to</span>
              <input value={dailyMax} onChange={(event) => setDailyMax(event.target.value)} inputMode="numeric" className={fieldClass} />
            </label>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">Start date</span>
            <input type="date" value={startDate} disabled={immediateStart} onChange={(event) => setStartDate(event.target.value)} className={fieldClass} />
          </label>
          <label className="flex items-start gap-3 text-base text-slate-800">
            <input type="checkbox" checked={immediateStart} onChange={(event) => setImmediateStart(event.target.checked)} className="mt-1 accent-emerald-600" />
            Immediate start
          </label>
          <Pills
            label="Pay"
            value={pay}
            options={[
              { value: "salary_super_package", label: "Salary + Super (incl. accommodation & bills)" },
              { value: "abn_daily", label: "ABN & Daily Rate" },
            ]}
            onChange={setPay}
          />
          {pay === "abn_daily" ? (
            <p className="text-sm text-slate-600">
              Tip: Permanent ABN engagements normally require an independent corporate management entity (Pty Ltd) rather than individual sole-trader payroll.
            </p>
          ) : team !== "individual" ? (
            <Pills
              label="Salary package"
              value={salaryScope}
              options={[
                { value: "combined_couple", label: "Combined couple package" },
                { value: "single", label: "Per person / Single salary" },
              ]}
              onChange={setSalaryScope}
            />
          ) : null}
          <Pills
            label="Cleaning expectation"
            value={property.cleaning}
            options={CLEANING_EXPECTATIONS.map((item) => ({ value: item, label: cleaningLabel(item) }))}
            onChange={(cleaning) => setProperty({ ...property, cleaning })}
          />
        </div>
      )}

      <PropertyDetailsFields
        value={property}
        onChange={setProperty}
        trainOnSoftware={{ checked: trainPms, onChange: setTrainPms }}
      />

      <Pills
        label="Computer"
        value={computerRequired[0] ?? ""}
        options={COMPUTER_SKILLS.map((item) => ({ value: item, label: item }))}
        onChange={(item) =>
          setComputerRequired((current) =>
            current.includes(item) ? current.filter((value) => value !== item) : [...current, item],
          )
        }
      />
      <div className="flex flex-wrap gap-2">
        {computerRequired.map((item) => (
          <span key={item} className="rounded-full bg-emerald-800 px-3 py-1 text-sm font-semibold text-white">{item}</span>
        ))}
      </div>
      <Pills
        label="Marketing"
        value={marketingRequired[0] ?? ""}
        options={MARKETING_SKILLS.map((item) => ({ value: item, label: item }))}
        onChange={(item) =>
          setMarketingRequired((current) =>
            current.includes(item) ? current.filter((value) => value !== item) : [...current, item],
          )
        }
      />
      <div className="flex flex-wrap gap-2">
        {marketingRequired.map((item) => (
          <span key={item} className="rounded-full bg-emerald-800 px-3 py-1 text-sm font-semibold text-white">{item}</span>
        ))}
      </div>

      <label className="flex items-start gap-3 text-base text-slate-800">
        <input type="checkbox" checked={openToFirstRole} onChange={(event) => setOpenToFirstRole(event.target.checked)} className="mt-1 accent-emerald-600" />
        Open to first-time managers
      </label>
      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">About the role</span>
        <textarea value={summary} onChange={(event) => setSummary(event.target.value)} rows={4} className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400" />
      </label>
      {relief ? null : (
        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">Roster</span>
          <textarea value={rosterNotes} onChange={(event) => setRosterNotes(event.target.value)} rows={3} className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400" />
        </label>
      )}
      {pay === "salary_super_package" && !relief ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">Salary from</span>
            <input value={salaryMin} onChange={(event) => setSalaryMin(event.target.value)} inputMode="numeric" className={fieldClass} />
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">Salary to</span>
            <input value={salaryMax} onChange={(event) => setSalaryMax(event.target.value)} inputMode="numeric" className={fieldClass} />
          </label>
        </div>
      ) : null}

      {error ? <p className="text-base text-red-600">{error}</p> : null}
      <button type="submit" disabled={isPending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
        {isPending ? (
          <>
            Saving
            <LoaderCircle className="h-5 w-5 animate-spin" />
          </>
        ) : (
          submitLabel
        )}
      </button>
    </form>
  );
}
