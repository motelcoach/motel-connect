"use client";

import { useEffect, useState } from "react";
import type { OwnerPlacementCard, PlacementStatus } from "@/lib/types";

const STATUS_LABEL: Record<PlacementStatus, string> = {
  paid: "Active hire",
  refund_requested: "Refund requested",
  refunded: "Refunded",
};

function remainingLabel(expiresAt: string | null, now: number) {
  if (!expiresAt) return "Guarantee date not set";
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "Guarantee ended";
  const days = Math.ceil(ms / 86_400_000);
  return `${days} day${days === 1 ? "" : "s"} remaining`;
}

function feeLabel(cents: number) {
  if (cents <= 0) return "Included. Your first recruitment is free.";
  return (cents / 100).toLocaleString("en-AU", {
    style: "currency",
    currency: "AUD",
  });
}

export function PlacementsBoard({
  placements,
}: {
  placements: OwnerPlacementCard[];
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (placements.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
        No hires yet. Confirm a hire from Browse once you can contact the manager.
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {placements.map((placement) => (
        <li
          key={placement.id}
          className="rounded-xl border border-emerald-100 bg-emerald-50/30 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="font-serif text-2xl font-medium text-slate-900">
              {placement.managerName}
            </h2>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900">
              {STATUS_LABEL[placement.status]}
            </span>
          </div>
          <p className="mt-3 text-base text-slate-700">
            {feeLabel(placement.amountAud)}
          </p>
          {placement.amountAud > 0 ? (
            <p className="mt-1 text-base font-semibold text-emerald-800">
              {remainingLabel(placement.guaranteeExpiresAt, now)}
            </p>
          ) : null}
          {placement.hiredAt ? (
            <p className="mt-1 text-sm text-slate-500">
              Hired{" "}
              {new Date(placement.hiredAt).toLocaleDateString("en-AU", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
