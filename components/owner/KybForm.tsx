"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { saveCouncilRates, saveOwnerKyb } from "@/app/actions/kyb";
import { uploadPrivateFile } from "@/lib/private-upload";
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
  const [abn, setAbn] = useState(initial.abn);
  const [acknowledged, setAcknowledged] = useState(initial.ownershipAcknowledged);
  const [kybStatus, setKybStatus] = useState(initial.kybStatus);
  const [ratesSaved, setRatesSaved] = useState(initial.councilRatesSaved);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "rates" | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || isPending) return;
    setError(null);
    setNotice(null);
    setBusy("save");
    startTransition(async () => {
      const result = await saveOwnerKyb({
        fullName,
        phone,
        motelName,
        abn,
        acknowledged,
      });
      setBusy(null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKybStatus(result.data.kybStatus);
      setNotice("Motel details saved.");
    });
  }

  async function uploadRates(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    setNotice(null);
    if (file.size > 10 * 1024 * 1024) {
      setError("That file is over the 10 MB limit.");
      return;
    }
    setBusy("rates");
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";
      const path = await uploadPrivateFile(
        "verification-docs",
        file,
        `council-rates-${Date.now()}.${extension}`,
      );
      const saved = await saveCouncilRates({ path });
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      setRatesSaved(true);
      setKybStatus(saved.data.kybStatus);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The rates notice could not be uploaded.",
      );
    } finally {
      setBusy(null);
    }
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
      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          ABN
        </span>
        <input
          value={abn}
          onChange={(event) => setAbn(event.target.value)}
          inputMode="numeric"
          placeholder="11 digits"
          className={fieldClass}
          required
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-base font-semibold text-slate-800">
          Council Rates Notice
        </span>
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          disabled={busy !== null}
          onChange={(event) => void uploadRates(event.target.files?.[0])}
          className="block w-full rounded-xl border border-emerald-100 bg-white px-4 py-3 text-base text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-800 file:px-4 file:py-2 file:text-base file:font-semibold file:text-white"
        />
        <span className="mt-2 block text-sm font-semibold text-emerald-800">
          {ratesSaved ? "Council Rates Notice saved" : "Not uploaded"}
        </span>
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
        disabled={busy !== null || !acknowledged}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {busy === "save" ? (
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
