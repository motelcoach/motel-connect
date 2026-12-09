"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveSpecialistProfile } from "@/app/actions/specialist";
import {
  AU_STATES,
  SPECIALIST_HELPS,
  SPECIALIST_PRACTICES,
  type SpecialistHelps,
  type SpecialistPractice,
  type SpecialistProfile,
} from "@/lib/specialists";

const selected =
  "rounded-full bg-emerald-800 px-4 py-2 text-sm font-semibold text-white";
const quiet =
  "rounded-full border border-emerald-950/10 bg-emerald-950/[0.04] px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-50";

export function SpecialistProfileForm({
  initial,
}: {
  initial: SpecialistProfile | null;
}) {
  const [practice, setPractice] = useState<SpecialistPractice | "">(
    initial?.practice ?? "",
  );
  const [helps, setHelps] = useState<SpecialistHelps | "">(initial?.helps ?? "");
  const [businessName, setBusinessName] = useState(initial?.businessName ?? "");
  const [abn, setAbn] = useState(initial?.abn ?? "");
  const [states, setStates] = useState<string[]>(initial?.states ?? []);
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggleState(state: string) {
    setStates((current) =>
      current.includes(state)
        ? current.filter((item) => item !== state)
        : [...current, state],
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!practice || !helps || pending) return;
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await saveSpecialistProfile({
        practice,
        helps,
        businessName,
        abn,
        states,
        summary,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-8">
      <fieldset>
        <legend className="text-base font-semibold text-slate-800">
          Your practice
        </legend>
        <div className="mt-4 flex flex-wrap gap-2">
          {SPECIALIST_PRACTICES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPractice(item.id)}
              className={practice === item.id ? selected : quiet}
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold text-slate-800">
          Who you work with
        </legend>
        <div className="mt-4 flex flex-wrap gap-2">
          {SPECIALIST_HELPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setHelps(item.id)}
              className={helps === item.id ? selected : quiet}
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Business name
        </span>
        <input
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
          required
          className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          ABN
        </span>
        <input
          value={abn}
          onChange={(event) => setAbn(event.target.value)}
          inputMode="numeric"
          placeholder="11 digits"
          className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
        />
      </label>

      <fieldset>
        <legend className="text-base font-semibold text-slate-800">
          States you cover
        </legend>
        <div className="mt-4 flex flex-wrap gap-2">
          {AU_STATES.map((state) => (
            <button
              key={state}
              type="button"
              onClick={() => toggleState(state)}
              className={states.includes(state) ? selected : quiet}
            >
              {state}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Short note
        </span>
        <textarea
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          maxLength={400}
          rows={4}
          className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400"
        />
      </label>

      {error ? <p className="text-base text-red-700">{error}</p> : null}
      {saved ? (
        <p className="text-base text-emerald-800">
          Saved. Owners will see specialists from inside Your motel once that
          list is open. Manager contact details and intro videos stay hidden.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || !practice || !helps}
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {pending ? "Saving" : "Save practice"}
      </button>
    </form>
  );
}
