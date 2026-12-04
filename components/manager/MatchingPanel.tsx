"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Shuffle } from "lucide-react";
import { saveMatchingPreferences } from "@/app/actions/manager-next-steps";
import { expressInterest } from "@/app/actions/openings";
import { decideUnmaskRequest } from "@/app/actions/trust";
import { formatAbn } from "@/lib/abr";
import { AU_STATES, openingRoleLabel } from "@/lib/opening-match";
import {
  RecruitmentPrefs,
  type RecruitmentPrefValues,
} from "@/components/manager/RecruitmentPrefs";
import type {
  ManagerMatching,
  ManagerOpening,
  MatchingStatus,
  UnmaskInboxItem,
} from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";
import { cn } from "@/lib/utils";

type MatchingPanelProps = {
  email: string;
  initialMatching: ManagerMatching | null;
  canGoLive: boolean;
  requests: UnmaskInboxItem[];
  openings: ManagerOpening[];
  verified: boolean;
  recruitment: RecruitmentPrefValues;
  openAustraliaWide?: boolean;
  preferredStates?: string[];
};

export function MatchingPanel({
  email,
  initialMatching,
  canGoLive,
  requests,
  openings,
  verified,
  recruitment: initialRecruitment,
  openAustraliaWide = false,
  preferredStates = [],
}: MatchingPanelProps) {
  const router = useRouter();
  const [status] = useState<MatchingStatus>(
    initialMatching?.status ?? "paused",
  );
  const [locations, setLocations] = useState(
    initialMatching?.preferred_locations.join(", ") ?? "",
  );
  const [australiaWide, setAustraliaWide] = useState(openAustraliaWide);
  const [states, setStates] = useState(preferredStates);
  const [notes, setNotes] = useState(initialMatching?.notes ?? "");
  const [roles, setRoles] = useState(openings);
  const [recruitment, setRecruitment] = useState(initialRecruitment);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [inbox, setInbox] = useState(requests);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function decide(
    requestId: string,
    status: "approved" | "declined",
  ) {
    setError(null);
    setDecidingId(requestId);
    const result = await decideUnmaskRequest({ requestId, status });
    setDecidingId(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setInbox((current) =>
      current.map((item) =>
        item.id === requestId ? { ...item, status } : item,
      ),
    );
    router.refresh();
  }

  async function shareProfile(openingId: string) {
    setError(null);
    setSharingId(openingId);
    const result = await expressInterest(openingId);
    setSharingId(null);
    if (!result.ok) {
      setError(result.error);
      if (result.error.startsWith("Your profile was shared")) {
        setRoles((current) =>
          current.map((opening) =>
            opening.id === openingId ? { ...opening, shared: true } : opening,
          ),
        );
      }
      return;
    }
    setRoles((current) =>
      current.map((opening) =>
        opening.id === openingId ? { ...opening, shared: true } : opening,
      ),
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);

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
        notes,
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

      router.refresh();
    });
  }

  return (
    <ManagerShell title="Locations">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h1 className="font-serif text-4xl font-medium text-slate-900">
          Locations and roles
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Set your preferred locations and roles when you are ready for owners
          to find you.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              Preferred locations
            </span>
            <input
              value={locations}
              onChange={(event) => setLocations(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
              placeholder="Cairns, Townsville, Brisbane"
            />
            <span className="mt-2 block text-sm text-slate-500">
              Separate locations with commas.
            </span>
          </label>

          <div>
            <p className="mb-3 text-base font-semibold text-slate-800">
              States you will work in
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAustraliaWide((current) => !current)}
                className={cn(
                  "rounded-full px-4 py-2 text-base font-semibold",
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
                    "rounded-full px-4 py-2 text-base font-semibold",
                    states.includes(code)
                      ? "bg-emerald-800 text-white"
                      : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100",
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
            <span className="mt-2 block text-sm text-slate-500">
              Australia-wide covers every state. A state covers every town in
              it. Town notes still narrow a match.
            </span>
          </div>

          <RecruitmentPrefs value={recruitment} onChange={setRecruitment} />

        <div className="mt-10 border-t border-emerald-100 pt-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Roles that fit you
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Open roles that match your locations and the work you want.
            Booking software can match exactly, or the owner may train you.
            You are emailed when you are Verified and ready for owners.
          </p>
          <ul className="mt-4 space-y-3">
            {roles.length === 0 ? (
              <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
                No matching roles yet.
              </li>
            ) : (
              roles.map((opening) => (
                <li
                  key={opening.id}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4"
                >
                  <p className="text-lg font-semibold text-slate-900">
                    {opening.motelName}
                  </p>
                  <p className="mt-1 text-base text-emerald-800">
                    {openingRoleLabel(opening.roleType)} · {opening.location}
                  </p>
                  <p className="mt-1 text-base text-slate-600">
                    {opening.bookingSystem ?? "Any booking software"}
                    {opening.liveIn ? " · Live-in" : ""}
                  </p>
                  <p className="mt-2 text-base text-slate-700">{opening.summary}</p>
                  {opening.cleaningWarning ? (
                    <p className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">
                      Hands-on room cleaning required
                    </p>
                  ) : null}
                  {opening.skillWarning ? (
                    <p className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900">
                      {opening.skillWarning}
                    </p>
                  ) : null}
                  {opening.summaryLines.length > 0 ? (
                    <ul className="mt-3 space-y-1 text-base text-slate-700">
                      {opening.summaryLines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  ) : null}
                  {opening.shared ? (
                    <p className="mt-4 text-base font-semibold text-emerald-800">
                      Shared with owner ✓
                    </p>
                  ) : verified ? (
                    <button
                      type="button"
                      disabled={sharingId === opening.id}
                      onClick={() => void shareProfile(opening.id)}
                      className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {sharingId === opening.id
                        ? "Sharing"
                        : "I'm interested — share my profile"}
                    </button>
                  ) : (
                    <Link
                      href="/motel-manager/hub"
                      className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
                    >
                      Finish verification to apply
                    </Link>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="mt-10 border-t border-emerald-100 pt-6">
          <h2 className="text-xl font-semibold text-slate-900">
            Owner requests
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Approving a request lets that owner see your contact details.
          </p>
          <ul className="mt-4 space-y-3">
            {inbox.length === 0 ? (
              <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
                No owner unlock requests yet.
              </li>
            ) : (
              inbox.map((request) => {
                const place = [request.suburb, request.state]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <li
                    key={request.id}
                    className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="text-lg font-semibold text-slate-900">
                        {request.motelName}
                      </p>
                      <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                        {request.status}
                      </span>
                    </div>
                    <p className="mt-1 text-base text-slate-600">
                      {request.abn ? `ABN ${formatAbn(request.abn)}` : "ABN not supplied"}
                      {place ? ` · ${place}` : ""}
                      {request.roomCount !== null
                        ? ` · ${request.roomCount} rooms`
                        : ""}
                    </p>
                    <p className="mt-1 text-base text-emerald-800">
                      {request.roleOffered || "Role not specified"}
                    </p>
                    {request.message ? (
                      <p className="mt-2 text-base text-slate-700">{request.message}</p>
                    ) : null}
                    {request.status === "pending" ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={decidingId === request.id}
                          onClick={() => void decide(request.id, "approved")}
                          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={decidingId === request.id}
                          onClick={() => void decide(request.id, "declined")}
                          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
                        >
                          Decline
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })
            )}
          </ul>
        </div>

        <div className="mt-10 border-t border-emerald-100 pt-6">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              Notes for owners (optional)
            </span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              className="w-full rounded-xl border border-emerald-100 px-4 py-3 text-lg outline-none focus:border-emerald-400"
              placeholder="Available from March. Strong in night audit and couples roles."
            />
          </label>

          {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}

          <button
            type="submit"
            disabled={isPending}
            className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isPending ? (
              <>
                Saving
                <LoaderCircle className="h-5 w-5 animate-spin" />
              </>
            ) : (
              <>
                Save locations and roles
                <Shuffle className="h-5 w-5" />
              </>
            )}
          </button>
        </div>
        </form>
      </div>
    </ManagerShell>
  );
}
