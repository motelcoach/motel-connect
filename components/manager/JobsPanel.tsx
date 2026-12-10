"use client";

import { useState } from "react";
import Link from "next/link";
import { expressInterest } from "@/app/actions/openings";
import { openingRoleLabel } from "@/lib/opening-match";
import type { ManagerOpening } from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";

type JobsPanelProps = {
  openings: ManagerOpening[];
  verified: boolean;
};

export function JobsPanel({ openings, verified }: JobsPanelProps) {
  const [roles, setRoles] = useState(openings);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <ManagerShell title="Jobs">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h1 className="font-serif text-4xl font-medium text-slate-900">
          Available jobs
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Roles motel owners have posted.
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-base text-red-600">
            {error}
          </p>
        ) : null}
        <ul className="mt-6 space-y-3">
          {roles.length === 0 ? (
            <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
              No roles posted yet.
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
    </ManagerShell>
  );
}
