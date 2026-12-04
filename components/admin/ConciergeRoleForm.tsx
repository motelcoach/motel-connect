"use client";

import { useState } from "react";
import { createConciergeRole } from "@/app/actions/concierge";
import { RoleDraftForm } from "@/components/owner/RoleDraftForm";

export function ConciergeRoleForm() {
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="mt-6">
      <h2 className="font-serif text-3xl font-medium text-slate-900">
        Create a role for a client
      </h2>
      <p className="mt-2 text-base text-slate-600">
        Prepare the listing and email the owner a private approval link. Matching
        managers are emailed only after they approve it.
      </p>
      <div className="mt-6">
        <RoleDraftForm
          submitLabel="Email approval link"
          onSubmit={async (values) => {
            setDevUrl(null);
            setNotice(null);
            const result = await createConciergeRole(values);
            if (!result.ok) return result;
            setNotice("Approval email sent.");
            setDevUrl(result.data.devUrl);
            return { ok: true };
          }}
        />
      </div>
      {notice ? (
        <p className="mt-4 text-base font-semibold text-emerald-800">{notice}</p>
      ) : null}
      {devUrl ? (
        <a
          href={devUrl}
          className="mt-3 inline-flex min-h-12 items-center rounded-xl border border-emerald-200 px-5 text-base font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          Open Client Approval Link (Dev)
        </a>
      ) : null}
    </div>
  );
}
