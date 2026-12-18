"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus } from "lucide-react";
import { createManagerReference } from "@/app/actions/manager-next-steps";
import type { ManagerReference } from "@/lib/types";
import { ManagerShell } from "@/components/manager/ManagerShell";
import { cn } from "@/lib/utils";

type ReferencesPanelProps = {
  email: string;
  initialReferences: ManagerReference[];
  showDevVouchLink: boolean;
  embedded?: boolean;
};

export function ReferencesPanel({
  email,
  initialReferences,
  showDevVouchLink,
  embedded = false,
}: ReferencesPanelProps) {
  const router = useRouter();
  const [references, setReferences] = useState(initialReferences);
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [motelName, setMotelName] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setError(null);

    startTransition(async () => {
      const result = await createManagerReference({
        manager_email: email,
        owner_name: ownerName,
        owner_email: ownerEmail,
        owner_phone: ownerPhone,
        motel_name: motelName,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setReferences((current) => [result.data, ...current]);
      setNotice(result.emailNotice ?? null);
      setOwnerName("");
      setOwnerEmail("");
      setOwnerPhone("");
      setMotelName("");
      router.refresh();
    });
  }

  const panel = (
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h1 className="font-serif text-4xl font-medium text-slate-900">
          Former owner references
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Add a former owner. We email them a private link. Only that link can
          confirm the reference.
        </p>

        <form onSubmit={handleAdd} className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              Owner name
            </span>
            <input
              value={ownerName}
              onChange={(event) => setOwnerName(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
              placeholder="Sam Owner"
              required
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              Owner email
            </span>
            <input
              type="email"
              value={ownerEmail}
              onChange={(event) => setOwnerEmail(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
              placeholder="owner@example.com"
              required
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              Owner phone
            </span>
            <input
              value={ownerPhone}
              onChange={(event) => setOwnerPhone(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
              placeholder="0400 000 000"
              required
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-base font-semibold text-slate-800">
              Motel Name
            </span>
            <input
              value={motelName}
              onChange={(event) => setMotelName(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400"
              placeholder="Harbour View Motel"
              required
            />
          </label>

          {notice ? <p className="text-base text-slate-600">{notice}</p> : null}
          {error ? <p className="text-base text-red-600">{error}</p> : null}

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
              <>
                Request reference
                <Plus className="h-5 w-5" />
              </>
            )}
          </button>
        </form>

        <ul className="mt-10 space-y-3">
          {references.length === 0 ? (
            <li className="text-lg text-slate-600">No references yet.</li>
          ) : (
            references.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-slate-900">
                      {item.owner_name}
                    </p>
                    <p className="text-base text-slate-600">
                      {item.motel_name} · {item.owner_email}
                    </p>
                    <p
                      className={cn(
                        "mt-2 inline-flex rounded-full px-3 py-1 text-sm font-semibold",
                        item.status === "confirmed"
                          ? "bg-emerald-800 text-white"
                          : "bg-white text-emerald-800 ring-1 ring-emerald-200",
                      )}
                    >
                      {item.status}
                    </p>
                  </div>
                  {showDevVouchLink && item.status === "pending" && item.token ? (
                    <a
                      href={`/vouch/${item.token}`}
                      className="text-sm text-slate-500 underline-offset-2 hover:underline"
                    >
                      Open reference link (Dev)
                    </a>
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
  );

  if (embedded) return panel;
  return <ManagerShell title="References">{panel}</ManagerShell>;
}
