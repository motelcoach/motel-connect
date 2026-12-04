"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { saveCouncilRates, saveOwnerKyb } from "@/app/actions/kyb";
import { uploadPrivateFile } from "@/lib/private-upload";
import { PropertyDetailsFields } from "@/components/owner/PropertyDetailsFields";
import { DEFAULT_PROPERTY, type PropertyDefaults } from "@/lib/recruitment";
import type { KybStatus, OwnerKyb, StripeIdentityStatus } from "@/lib/types";

const STATES = ["ACT", "NSW", "NT", "QLD", "SA", "TAS", "VIC", "WA"];

const STATUS_LABEL: Record<KybStatus | StripeIdentityStatus, string> = {
  unverified: "Unverified",
  pending: "Pending",
  verified: "Verified",
};

const fieldClass =
  "min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400";

export function KybForm({
  initial,
  approvedSoftware = [],
}: {
  initial: OwnerKyb;
  approvedSoftware?: string[];
}) {
  const [fullName, setFullName] = useState(initial.fullName);
  const [motelName, setMotelName] = useState(initial.motelName);
  const [abn, setAbn] = useState(initial.abn);
  const [suburb, setSuburb] = useState(initial.suburb);
  const [state, setState] = useState(initial.state);
  const [property, setProperty] = useState<PropertyDefaults>({
    roomCount: initial.roomCount,
    accommodationType: initial.accommodationType ?? DEFAULT_PROPERTY.accommodationType,
    primaryPms: initial.primaryPms ?? "",
    channelManager: initial.channelManager ?? "",
    receptionHours: initial.receptionHours ?? "",
    cleaning: initial.cleaning ?? DEFAULT_PROPERTY.cleaning,
    maintenance: initial.maintenance ?? DEFAULT_PROPERTY.maintenance,
    pets: initial.pets ?? DEFAULT_PROPERTY.pets,
    restaurant: initial.restaurant ?? DEFAULT_PROPERTY.restaurant,
  });
  const [kybStatus, setKybStatus] = useState(initial.kybStatus);
  const [ratesSaved, setRatesSaved] = useState(initial.councilRatesSaved);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "rates" | "identity" | null>(null);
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
        motelName,
        abn,
        suburb,
        state,
        roomCount: property.roomCount,
        accommodationType: property.accommodationType,
        primaryPms: property.primaryPms,
        channelManager: property.channelManager,
        receptionHours: property.receptionHours,
        cleaning: property.cleaning,
        maintenance: property.maintenance,
        pets: property.pets,
        restaurant: property.restaurant,
      });
      setBusy(null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setKybStatus(result.data.kybStatus);
      setNotice("Motel details saved. Your ABN confirms you own this motel.");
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
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900">
          Ownership {STATUS_LABEL[kybStatus]}
        </span>
      </div>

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
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">
            Suburb
          </span>
          <input
            value={suburb}
            onChange={(event) => setSuburb(event.target.value)}
            className={fieldClass}
            required
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-base font-semibold text-slate-800">
            State
          </span>
          <select
            value={state}
            onChange={(event) => setState(event.target.value)}
            className={fieldClass}
            required
          >
            <option value="">Choose</option>
            {STATES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="border-t border-emerald-100 pt-5">
        <h2 className="font-serif text-2xl font-medium text-slate-900">
          Property information
        </h2>
        <p className="mt-2 text-base text-slate-600">
          Save this once. New roles start from these details, and you can
          change them on a single listing.
        </p>
        <div className="mt-5">
          <PropertyDetailsFields
            value={property}
            onChange={setProperty}
            approvedSoftware={approvedSoftware}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={busy !== null}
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

      {notice ? (
        <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-base text-slate-700">
          {notice}
        </p>
      ) : null}
      {error ? <p className="text-base text-red-600">{error}</p> : null}
    </form>
  );
}
