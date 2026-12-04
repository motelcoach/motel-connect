"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { saveVerificationDocument } from "@/app/actions/trust";
import { uploadPrivateFile } from "@/lib/private-upload";
import type { StripeIdentityStatus } from "@/lib/types";

type AuditProofCardProps = {
  paygDocPath: string | null;
  acicPoliceDocPath: string | null;
  stripeIdentityStatus: StripeIdentityStatus;
};

export function AuditProofCard({
  paygDocPath,
  acicPoliceDocPath,
}: AuditProofCardProps) {
  const [paygSaved, setPaygSaved] = useState(Boolean(paygDocPath));
  const [acicSaved, setAcicSaved] = useState(Boolean(acicPoliceDocPath));
  const [busy, setBusy] = useState<"payg" | "acic" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(kind: "payg" | "acic", file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    setNotice(null);

    if (file.size > 10 * 1024 * 1024) {
      setError("That file is over the 10 MB limit.");
      return;
    }

    setBusy(kind);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";
      const path = await uploadPrivateFile(
        "verification-docs",
        file,
        `${kind}-${Date.now()}.${extension}`,
      );
      const saved = await saveVerificationDocument({ kind, path });
      if (!saved.ok) {
        setError(saved.error);
        return;
      }
      if (kind === "payg") setPaygSaved(true);
      else setAcicSaved(true);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The document could not be uploaded.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
      <h2 className="font-serif text-3xl font-medium text-slate-900">
        Optional trust badges
      </h2>
      <p className="mt-3 text-lg text-slate-600">
        Optional, or complete later before a hire. A police check, photo ID,
        and payslip are extra trust badges. You can be Verified without them.
      </p>

      <div className="mt-6 space-y-5">
        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">
            Payslip or tax summary (optional)
          </span>
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            disabled={busy !== null}
            onChange={(event) => void upload("payg", event.target.files?.[0])}
            className="block w-full rounded-xl border border-emerald-100 bg-white px-4 py-3 text-base text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-800 file:px-4 file:py-2 file:text-base file:font-semibold file:text-white"
          />
          <span className="mt-2 block text-sm text-slate-500">
            Redact your TFN. Keep the motel legal entity visible.
          </span>
          <span className="mt-2 block text-sm font-semibold text-emerald-800">
            {paygSaved ? "Payslip saved" : "Not added yet"}
          </span>
        </label>

        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">
            Police check and work rights (optional)
          </span>
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            disabled={busy !== null}
            onChange={(event) => void upload("acic", event.target.files?.[0])}
            className="block w-full rounded-xl border border-emerald-100 bg-white px-4 py-3 text-base text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-800 file:px-4 file:py-2 file:text-base file:font-semibold file:text-white"
          />
          <span className="mt-2 block text-sm font-semibold text-emerald-800">
            {acicSaved ? "Police check saved" : "Not added yet"}
          </span>
        </label>
      </div>

      {notice ? (
        <p className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-base text-slate-700">
          {notice}
        </p>
      ) : null}
      {error ? <p className="mt-4 text-base text-red-600">{error}</p> : null}
    </div>
  );
}
