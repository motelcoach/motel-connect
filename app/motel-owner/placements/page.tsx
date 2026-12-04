import type { Metadata } from "next";
import { listOwnerPlacements } from "@/app/actions/kyb";
import { EmailGate } from "@/components/manager/EmailGate";
import { OwnerHeader } from "@/components/owner/OwnerHeader";
import { PlacementsBoard } from "@/components/owner/PlacementsBoard";
import { emailForRole } from "@/lib/auth/guard";

export const metadata: Metadata = {
  title: "Placements | Motel Connect",
  description:
    "Active motel manager hires and the 90-day cash refund guarantee.",
};

export default async function OwnerPlacementsPage() {
  const email = await emailForRole("owner");
  if (!email) {
    return (
      <EmailGate
        role="owner"
        title="Your hires & guarantee"
        body="Sign up as a Motel Owner to see hires and the 90-day guarantee."
      />
    );
  }

  const placements = await listOwnerPlacements();

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <OwnerHeader email={email} eyebrow="Hires" />
        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Your hires & guarantee
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Your first recruitment is free. Confirmed hires are listed here.
          </p>
          <div className="mt-8">
            {placements.ok ? (
              <PlacementsBoard placements={placements.data} />
            ) : (
              <p className="text-base text-red-600">{placements.error}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
