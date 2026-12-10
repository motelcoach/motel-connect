"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { saveMatchingPreferences } from "@/app/actions/manager-next-steps";
import {
  RecruitmentPrefs,
  type RecruitmentPrefValues,
} from "@/components/manager/RecruitmentPrefs";
import { AU_STATES } from "@/lib/opening-match";
import type { MatchingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type ProfilePreferencesProps = {
  email: string;
  status: MatchingStatus;
  canGoLive: boolean;
  locations: string;
  notes: string;
  australiaWide: boolean;
  states: string[];
  recruitment: RecruitmentPrefValues;
};

export function ProfilePreferences({
  email,
  status,
  canGoLive,
  locations: initialLocations,
  notes: initialNotes,
  australiaWide: initialAustraliaWide,
  states: initialStates,
  recruitment: initialRecruitment,
}: ProfilePreferencesProps) {
  const router = useRouter();
  const [bio, setBio] = useState(initialNotes);
  const [locations, setLocations] = useState(initialLocations);
  const [australiaWide, setAustraliaWide] = useState(initialAustraliaWide);
  const [states, setStates] = useState(initialStates);
  const [recruitment, setRecruitment] = useState(initialRecruitment);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);
    setSaved(false);

    if (status === "ready" && !canGoLive) {
      setError(
        "Get one confirmed reference and complete the Motel Capability test before owners can find you.",
      );
      return;
    }

    startTransition(async () => {
      const result = await saveMatchingPreferences({
        manager_email: email,
        status,
        preferred_locations: locations
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        notes: bio,
        open_australia_wide: australiaWide,
        preferred_states: states,
        abn_work_ready: recruitment.abnReady,
        residence_need: recruitment.residence,
        channel_managers_known: recruitment.channels,
        comfortable_hands_on_cleaning: recruitment.handsOnCleaning,
        comfortable_cooking_fb: recruitment.cooking,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-emerald-950/10 pt-6">
      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">Bio</span>
        <textarea
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          rows={3}
          className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-base outline-none focus:border-emerald-400"
          placeholder="A short introduction for motel owners."
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Preferred locations
        </span>
        <input
          value={locations}
          onChange={(event) => setLocations(event.target.value)}
          className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-base outline-none focus:border-emerald-400"
          placeholder="Cairns, Townsville, Brisbane"
        />
      </label>

      <div>
        <p className="mb-2 text-base font-semibold text-slate-800">
          States you will work in
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAustraliaWide((current) => !current)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-semibold",
              australiaWide
                ? "bg-emerald-800 text-white"
                : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
            )}
          >
            Australia-wide
          </button>
          {AU_STATES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() =>
                setStates((current) =>
                  current.includes(code)
                    ? current.filter((item) => item !== code)
                    : [...current, code],
                )
              }
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-semibold",
                states.includes(code)
                  ? "bg-emerald-800 text-white"
                  : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
              )}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <RecruitmentPrefs value={recruitment} onChange={setRecruitment} />

      {error ? (
        <p role="alert" className="text-base text-red-600">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="text-base font-semibold text-emerald-800">Profile saved.</p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {isPending ? (
          <>
            Saving
            <LoaderCircle className="h-5 w-5 animate-spin" />
          </>
        ) : (
          "Save profile"
        )}
      </button>
    </form>
  );
}
