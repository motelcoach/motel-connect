"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { saveOwnerKyb } from "@/app/actions/kyb";
import type { KybStatus, OwnerKyb, StripeIdentityStatus } from "@/lib/types";

const STATUS_LABEL: Record<KybStatus | StripeIdentityStatus, string> = {
  unverified: "Unverified",
  pending: "Pending",
  verified: "Verified",
};

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400";

const ACKNOWLEDGEMENT =
  "I acknowledge that I own or am acting on behalf of the motel indicated above. Trust and community is our focus on Motel Connect and any breach in our trust will result in your membership being revoked.";

export function KybForm({ initial }: { initial: OwnerKyb }) {
  const [fullName, setFullName] = useState(initial.fullName);
  const [phone, setPhone] = useState(initial.phone);
  const [motelName, setMotelName] = useState(initial.motelName);
  const [acknowledged, setAcknowledged] = useState(initial.ownershipAcknowledged);
  const [kybStatus, setKybStatus] = useState(initial.kybStatus);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || isPending) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    startTransition(async () => {
      const result = await saveOwnerKyb({
        fullName,
        phone,
        motelName,
        acknowledged,
      });
      setBusy(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKybStatus(result.data.kybStatus);
      setNotice("Motel details saved.");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-left">
      <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900">
        Ownership {STATUS_LABEL[kybStatus]}
      </span>

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Your name
        </span>
        <input
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          className={fieldClass}
          required
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Mobile number
        </span>
        <input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="tel"
          placeholder="0400 000 000"
          className={fieldClass}
          required
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Motel name
        </span>
        <input
          value={motelName}
          onChange={(event) => setMotelName(event.target.value)}
          className={fieldClass}
          required
        />
      </label>
      <label className="flex items-start gap-3 text-base leading-relaxed text-slate-800">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
          className="mt-1 accent-emerald-700"
          required
        />
        <span>{ACKNOWLEDGEMENT}</span>
      </label>

      <button
        type="submit"
        disabled={busy || !acknowledged}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {busy ? (
          <>
            Saving
            <LoaderCircle className="h-5 w-5 animate-spin" />
          </>
        ) : (
          "Save motel details"
        )}
      </button>

      {notice ? (
        <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-base text-slate-700">
          {notice}
        </p>
      ) : null}
      {error ? <p className="text-base text-red-600">{error}</p> : null}
    </form>
  );
}
