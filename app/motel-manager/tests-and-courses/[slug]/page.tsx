import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCapabilitySession } from "@/app/actions/capability-tests";
import { CapabilityTestRunner } from "@/components/manager/CapabilityTestRunner";
import { EmailGate } from "@/components/manager/EmailGate";
import { emailForRole } from "@/lib/auth/guard";
import { capabilityBySlug } from "@/lib/capability-tests";

export const metadata: Metadata = {
  title: "Capability test | Motel Connect",
};

export default async function CapabilityTestPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!capabilityBySlug(slug)) notFound();

  const email = await emailForRole("manager");
  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Capability test"
        body="Sign in as a motel manager to sit this timed test."
      />
    );
  }

  const session = await getCapabilitySession(slug);
  if (!session.ok) {
    return (
      <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-8 text-center">
          <h1 className="font-serif text-3xl font-medium text-slate-900">
            Test not ready
          </h1>
          <p className="mt-3 text-lg text-slate-600">{session.error}</p>
          <Link
            href="/motel-manager/tests-and-courses"
            className="mt-6 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            Back to Tests &amp; Courses
          </Link>
        </div>
      </section>
    );
  }

  return <CapabilityTestRunner initial={session.data} />;
}
