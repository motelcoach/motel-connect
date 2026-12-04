import type { Metadata } from "next";
import { listApprovedBookingSoftware } from "@/app/actions/booking-software";
import { getOwnerKyb } from "@/app/actions/kyb";
import { EmailGate } from "@/components/manager/EmailGate";
import { KybForm } from "@/components/owner/KybForm";
import { OwnerHeader } from "@/components/owner/OwnerHeader";
import { emailForRole } from "@/lib/auth/guard";

export const metadata: Metadata = {
  title: "Your motel | Motel Connect",
  description:
    "Save your motel ABN, council rates notice, and identity check.",
};

export default async function OwnerKybPage() {
  const email = await emailForRole("owner");
  if (!email) {
    return (
      <EmailGate
        role="owner"
        title="Your motel"
        body="Sign in first to add your motel name and ABN so we can confirm ownership."
      />
    );
  }

  const [profile, approvedSoftware] = await Promise.all([
    getOwnerKyb(),
    listApprovedBookingSoftware(),
  ]);

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <OwnerHeader email={email} eyebrow="Your motel" />
        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Your motel
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Add your motel name and ABN so we can confirm you own it. A
            confirmed motel gives more weight to a reference you have already
            given.
          </p>
          <div className="mt-8">
            {profile.ok && profile.data ? (
              <KybForm initial={profile.data} approvedSoftware={approvedSoftware} />
            ) : (
              <p className="text-base text-red-600">
                {profile.ok ? "Could not load your motel." : profile.error}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
