import type { Metadata } from "next";
import { listApprovedBookingSoftware } from "@/app/actions/booking-software";
import { listOwnerOpenings } from "@/app/actions/openings";
import { EmailGate } from "@/components/manager/EmailGate";
import { OpeningsPanel } from "@/components/owner/OpeningsPanel";
import { OwnerHeader } from "@/components/owner/OwnerHeader";
import { emailForRole } from "@/lib/auth/guard";

export const metadata: Metadata = {
  title: "Post a role | Motel Connect",
  description:
    "Post a motel role and email Verified managers who match the location, role, and booking software.",
};

export default async function OwnerOpeningsPage() {
  const email = await emailForRole("owner");
  if (!email) {
    return (
      <EmailGate
        role="owner"
        title="Post a role"
        body="Sign in as a motel owner to post a permanent, couple, or relief role."
      />
    );
  }

  const [openings, approvedSoftware] = await Promise.all([
    listOwnerOpenings(),
    listApprovedBookingSoftware(),
  ]);

  return (
    <section className="sky-canvas min-h-[100svh] px-6 py-10 md:px-8">
      <div className="mx-auto max-w-3xl">
        <OwnerHeader email={email} eyebrow="Roles" />
        <div className="mt-10 rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-6 sm:p-8">
          <h1 className="font-serif text-4xl font-medium text-slate-900">
            Post a role
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Your first role listing is free once your motel is verified. We
            email Verified managers who are ready for owners and match the
            town, the role, and the booking software. Their contact details
            stay hidden until they share their profile or approve a request.
          </p>
          <div className="mt-8">
            {openings.ok ? (
              <OpeningsPanel
                initial={openings.data.openings}
                needsMotel={openings.data.needsMotel}
                propertyDefaults={openings.data.property}
                approvedSoftware={approvedSoftware}
              />
            ) : (
              <p className="text-base text-red-600">{openings.error}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
