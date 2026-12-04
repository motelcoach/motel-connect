"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, X } from "lucide-react";
import { getManagerAuditTrail } from "@/app/actions/owner-interview";
import { CapabilityBenchmarks } from "@/components/owner/CapabilityBenchmarks";
import type { ManagerAuditTrail } from "@/lib/types";

const IDENTITY_LABEL = {
  unverified: "Not started",
  pending: "Pending",
  verified: "Verified",
} as const;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-emerald-100 py-3">
      <dt className="text-base text-slate-600">{label}</dt>
      <dd className="text-right text-base font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

export function AuditTrail({
  managerId,
  managerName,
  onClose,
}: {
  managerId: string;
  managerName: string;
  onClose: () => void;
}) {
  const [trail, setTrail] = useState<ManagerAuditTrail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getManagerAuditTrail(managerId).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setTrail(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [managerId]);

  const weight =
    trail && trail.weightMultiplier >= 2.5
      ? "2.5× confirmed motel owner"
      : "1.0× base";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="h-full w-full max-w-md overflow-y-auto border-l border-emerald-100 bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
              Their checks
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium text-slate-900">
              {managerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-emerald-50 hover:text-slate-900"
            aria-label="Close audit trail"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? <p className="mt-6 text-base text-red-600">{error}</p> : null}
        {!trail && !error ? (
          <p className="mt-6 inline-flex items-center gap-2 text-base text-slate-600">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            Opening their checks
          </p>
        ) : null}

        {trail ? (
          <dl className="mt-6">
            <Row
              label="Photo ID"
              value={IDENTITY_LABEL[trail.stripeIdentityStatus]}
            />
            <Row
              label="Payslip"
              value={trail.paygVerified ? "Verified" : "Not verified"}
            />
            <Row
              label="Confirmed owner reference"
              value={trail.vouchConfirmed ? "Confirmed" : "Not confirmed"}
            />
            <Row
              label="ABR match"
              value={
                trail.vouchConfirmed
                  ? trail.abrEntityMatched
                    ? "Matched"
                    : "Not matched"
                    : "No confirmed reference"
              }
            />
            <Row label="Reference weight" value={weight} />
            <Row
              label="Police check"
              value={trail.acicVerified ? "Verified" : "Not verified"}
            />
            <Row label="Work rights" value={trail.vevoVerified ? "Verified" : "Not verified"} />
            <Row
              label="Can be insured"
              value={trail.bondable ? "Yes" : "Not marked"}
            />
            <Row
              label="Booking software check"
              value={
                trail.pmsPassed
                  ? `Passed${trail.bestPmsScore !== null ? ` · ${trail.bestPmsScore}%` : ""}`
                  : "Not passed"
              }
            />
            <Row
              label="Operational path"
              value={
                trail.firstRole
                  ? "First role"
                  : trail.multiDivisionPassed
                    ? "Looks after more than the front desk"
                    : "Mostly one area of the motel"
              }
            />
            <Row
              label="Reservations"
              value={`${trail.reservationsPct}%`}
            />
            <Row label="Housekeeping" value={`${trail.housekeepingPct}%`} />
            <Row label="Maintenance" value={`${trail.maintenancePct}%`} />
            <Row label="Food and beverage" value={`${trail.fbPct}%`} />
          </dl>
        ) : null}
        {trail ? (
          <CapabilityBenchmarks items={trail.benchmarks ?? []} />
        ) : null}
      </div>
    </div>
  );
}
