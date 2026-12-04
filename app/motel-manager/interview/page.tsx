import type { Metadata } from "next";
import Link from "next/link";
import { getInterviewPlan } from "@/app/actions/interview";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { InterviewPanel } from "@/components/manager/InterviewPanel";
import { ManagerShell } from "@/components/manager/ManagerShell";

export const metadata: Metadata = {
  title: "Video Interview | Motel Connect",
  description: "Record your structured motel manager interview.",
};

export default async function ManagerInterviewPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Short intro video"
        body="Sign up as a Motel Manager first, then record a short intro for owners."
      />
    );
  }

  const plan = await getInterviewPlan();

  if (!plan.ok) {
    return (
        <ManagerShell title="Intro video">
        <div className="rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Short intro video
          </h1>
          <p className="mt-3 text-lg text-slate-600">{plan.error}</p>
          <Link
            href="/motel-manager/onboarding"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-800 px-5 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            Finish profile
          </Link>
        </div>
      </ManagerShell>
    );
  }

  return <InterviewPanel plan={plan.data} />;
}
