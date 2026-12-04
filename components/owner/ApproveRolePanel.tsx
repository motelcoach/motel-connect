"use client";

import { FormEvent, useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import {
  approveConciergeRole,
  finishConciergeProfile,
  type ConciergeReview,
} from "@/app/actions/concierge";
import { RoleDraftForm } from "@/components/owner/RoleDraftForm";
import { formatAbn } from "@/lib/abr";

function firstName(value: string) {
  return value.trim().split(/\s+/)[0] || "there";
}

export function ApproveRolePanel({ review }: { review: ConciergeReview }) {
  const [live, setLive] = useState(review.live);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function approveAsPrepared() {
    setError(null);
    startTransition(async () => {
      const result = await approveConciergeRole({ ...review, token: review.token });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setLive(true);
    });
  }

  function finish(event: FormEvent<HTMLFormElement>, skip: boolean) {
    event.preventDefault();
    setError(null);
    const data = new FormData(event.currentTarget);
    data.set("token", review.token);
    data.set("skip", skip ? "true" : "false");
    startTransition(async () => {
      const result = await finishConciergeProfile(data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      window.location.href = result.data.url;
    });
  }

  if (live) {
    return (
      <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
        <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
            Your role is live
          </p>
          <h1 className="mt-3 font-serif text-4xl font-medium text-slate-900">
            Finish setting up your {review.motelName} profile to browse available
            managers.
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Your first job listing and first manager hire are 100% free.
          </p>
          <form
            className="mt-8 space-y-5"
            onSubmit={(event) => finish(event, false)}
          >
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">Full name</span>
              <input name="fullName" defaultValue={review.clientName} className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400" />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">Phone</span>
              <input name="phone" defaultValue={review.clientPhone} className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400" />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">Motel name</span>
              <input name="motelName" defaultValue={review.motelName} className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400" />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">11-digit ABN</span>
              <input name="abn" defaultValue={review.abn} className="min-h-12 w-full rounded-xl border border-emerald-100 px-4 text-lg outline-none focus:border-emerald-400" />
            </label>
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-slate-800">
                Council rates notice (optional, for Verified status)
              </span>
              <input name="rates" type="file" accept="application/pdf,image/png,image/jpeg" className="block w-full rounded-xl border border-emerald-100 bg-white px-4 py-3 text-base text-slate-700" />
            </label>
            {error ? <p className="text-base text-red-600">{error}</p> : null}
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={isPending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
                {isPending ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}
                Save Profile & View Managers
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={(event) => {
                  const form = event.currentTarget.form;
                  if (form) finish({ preventDefault() {}, currentTarget: form } as FormEvent<HTMLFormElement>, true);
                }}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-emerald-200 px-5 text-lg font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-60"
              >
                Skip to Browse Managers
              </button>
            </div>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
        <h1 className="font-serif text-4xl font-medium text-slate-900">
          Hi {firstName(review.clientName)} — review your {review.motelName} role listing
        </h1>
        <p className="mt-3 text-lg text-slate-600">
          Your first job listing and first manager hire are 100% free.
        </p>
        <dl className="mt-8 space-y-3 text-base text-slate-700">
          <div><dt className="font-semibold text-slate-900">Role</dt><dd>{review.placementCategory === "relief" ? "Relief Manager" : "Permanent Management"} · {review.location}, {review.state}</dd></div>
          <div><dt className="font-semibold text-slate-900">ABN</dt><dd>{formatAbn(review.abn)}</dd></div>
          <div><dt className="font-semibold text-slate-900">Residence</dt><dd>{review.property.roomCount || "Room count not set"} rooms · {review.property.accommodationType.replaceAll("_", " ")}</dd></div>
          <div><dt className="font-semibold text-slate-900">Booking software</dt><dd>{review.property.primaryPms || "Not set"}{review.willingToTrain ? " · training offered" : ""}</dd></div>
          <div><dt className="font-semibold text-slate-900">About the role</dt><dd>{review.summary}</dd></div>
          {review.hideMotelName ? <div><dt className="font-semibold text-slate-900">Privacy</dt><dd>Motel name stays private until you connect.</dd></div> : null}
        </dl>
        <button type="button" onClick={() => setEditing((current) => !current)} className="mt-6 text-base font-semibold text-emerald-800">
          {editing ? "Hide editor" : "Edit details"}
        </button>
        {editing ? (
          <div className="mt-6">
            <RoleDraftForm
              initial={review}
              showClient={false}
              submitLabel="Approve & Publish Role Listing"
              onSubmit={async (values) => {
                const result = await approveConciergeRole({ ...values, token: review.token });
                if (!result.ok) return result;
                setLive(true);
                return { ok: true };
              }}
            />
          </div>
        ) : (
          <div className="mt-6">
            {error ? <p className="mb-3 text-base text-red-600">{error}</p> : null}
            <button type="button" onClick={approveAsPrepared} disabled={isPending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              {isPending ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}
              Approve & Publish Role Listing
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
