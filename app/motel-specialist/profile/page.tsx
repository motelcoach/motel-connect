import type { Metadata } from "next";
import Link from "next/link";
import { listManagerReferences } from "@/app/actions/manager-next-steps";
import { getSpecialistProfile } from "@/app/actions/specialist";
import { EmailGate } from "@/components/manager/EmailGate";
import { ReferencesPanel } from "@/components/manager/ReferencesPanel";
import { SpecialistProfileForm } from "@/components/specialist/SpecialistProfileForm";
import { emailForRole } from "@/lib/auth/guard";
import { resendConfigured } from "@/lib/resend";

export const metadata: Metadata = {
  title: "Your Business | Motel Connect",
  description:
    "Tell motel owners and managers what you do, and where you work.",
};

export default async function SpecialistProfilePage() {
  const email = await emailForRole("specialist");
  if (!email) {
    return (
      <EmailGate
        role="specialist"
        title="Your Business"
        body="Sign in with the email you use for your accounting, marketing, broking, coaching, or booking-system work."
      />
    );
  }

  const [profile, references] = await Promise.all([
    getSpecialistProfile(),
    listManagerReferences(),
  ]);

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <Link
            href="/"
            className="font-serif text-2xl font-semibold tracking-tight text-slate-900"
          >
            Motel Connect
          </Link>
          <p className="truncate text-sm font-medium text-emerald-800">
            Specialist · {email}
          </p>
        </div>

        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white p-6 shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Your Business
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            We connect motel owners to experienced advisors and service
            providers in the industry. We require two previous references from
            motel owners to verify your account. Once verified your profile
            will be visible for owners and managers to contact you.
          </p>
          {profile.ok ? (
            <SpecialistProfileForm initial={profile.data} />
          ) : (
            <p className="mt-6 text-base text-red-700">{profile.error}</p>
          )}
        </div>

        <div className="mt-8">
          <ReferencesPanel
            email={email}
            embedded
            initialReferences={references.ok ? references.data : []}
            showDevVouchLink={
              process.env.NODE_ENV === "development" && !resendConfigured()
            }
          />
        </div>
      </div>
    </section>
  );
}
