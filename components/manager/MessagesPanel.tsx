"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { decideUnmaskRequest } from "@/app/actions/trust";
import { formatAbn } from "@/lib/abr";
import type { UnmaskInboxItem } from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";

type MessagesPanelProps = {
  requests: UnmaskInboxItem[];
};

export function MessagesPanel({ requests }: MessagesPanelProps) {
  const router = useRouter();
  const [inbox, setInbox] = useState(requests);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(requestId: string, status: "approved" | "declined") {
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

  return (
    <ManagerShell title="Messages">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h1 className="font-serif text-4xl font-medium text-slate-900">Messages</h1>
        <h2 className="mt-8 text-xl font-semibold text-slate-900">Owner requests</h2>
        <p className="mt-2 text-base text-slate-600">
          Approving a request lets that owner see your contact details.
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-base text-red-600">
            {error}
          </p>
        ) : null}
        <ul className="mt-4 space-y-3">
          {inbox.length === 0 ? (
            <li className="rounded-xl border border-dashed border-emerald-200 px-5 py-8 text-center text-lg text-slate-600">
              No messages
            </li>
          ) : (
            inbox.map((request) => {
              const place = [request.suburb, request.state].filter(Boolean).join(", ");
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
                    {request.roomCount !== null ? ` · ${request.roomCount} rooms` : ""}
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
    </ManagerShell>
  );
}
