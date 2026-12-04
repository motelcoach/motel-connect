import type { Metadata } from "next";
import Link from "next/link";
import { AdminDesk } from "@/components/admin/AdminDesk";
import { isAdminEmail } from "@/lib/admin-access";
import { loadAdminQueues } from "@/lib/admin-queues";
import { getAuthenticatedEmail } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Verifications | Motel Connect",
  description: "Review owner KYB, manager audit files, and interview questions.",
};

function Gate({ title, body, href, label }: { title: string; body: string; href?: string; label?: string }) {
  return (
    <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-emerald-100 bg-white p-8 text-center">
        <h1 className="font-serif text-3xl font-medium text-slate-900">{title}</h1>
        <p className="mt-3 text-lg text-slate-600">{body}</p>
        {href && label ? (
          <Link
            href={href}
            className="mt-6 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            {label}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

export default async function AdminVerificationsPage() {
  const email = await getAuthenticatedEmail();
  if (!email) {
    return (
      <Gate
        title="Founder review"
        body="Sign in with an admin email to open the verification desk."
        href="/motel-owner"
        label="Sign in"
      />
    );
  }

  if (!isAdminEmail(email)) {
    return (
      <Gate
        title="Founder review"
        body="This review desk is limited to the emails listed in ADMIN_EMAILS."
      />
    );
  }

  const queues = await loadAdminQueues();
  if (!queues) {
    return (
      <Gate
        title="Founder review"
        body="This review desk is limited to the emails listed in ADMIN_EMAILS."
      />
    );
  }

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="font-serif text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
          <p className="text-sm font-medium text-emerald-800 sm:text-base">
            Verifications · {email}
          </p>
        </div>
        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white p-6 sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Verification desk
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Verify owner KYB, turn manager audit badges on, and edit the
            interview and crisis questions.
          </p>
          <div className="mt-8">
            <AdminDesk queues={queues} />
          </div>
        </div>
      </div>
    </section>
  );
}
