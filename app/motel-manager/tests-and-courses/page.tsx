import type { Metadata } from "next";
import { listApprovedBookingSoftware } from "@/app/actions/booking-software";
import { listCapabilityCards } from "@/app/actions/capability-tests";
import { getManagerTrustState } from "@/app/actions/trust";
import { CAPABILITY_CATALOG } from "@/lib/capability-tests";
import { emailForRole } from "@/lib/auth/guard";
import { requireSession } from "@/lib/auth/session";
import { EmailGate } from "@/components/manager/EmailGate";
import { TestsAndCourses } from "@/components/manager/TestsAndCourses";
import type { ManagerTrustState } from "@/lib/types";

export const metadata: Metadata = {
  title: "Tests & Courses | Motel Connect",
  description: "Capability tests and the GuestPoint desk briefing for motel managers.",
};

const emptyTrust: ManagerTrustState = {
  crisisVideoPath: null,
  crisisPromptId: null,
  paygDocPath: null,
  acicPoliceDocPath: null,
  stripeIdentityStatus: "unverified",
};

export default async function TestsAndCoursesPage() {
  const email = await emailForRole("manager");
  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Tests & Courses"
        body="Sign in as a motel manager to open the capability tests and the GuestPoint briefing."
      />
    );
  }

  const session = await requireSession();
  const [cards, trust, badge] = await Promise.all([
    listCapabilityCards(),
    getManagerTrustState(),
    session
      ? session.supabase
          .from("manager_profiles")
          .select("guestpoint_badge")
          .eq("email", session.email)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const fallback = CAPABILITY_CATALOG.map((item) => ({
    slug: item.slug,
    title: item.title,
    description: item.description,
    timeLimitSeconds: item.minutes * 60,
    questionCount: 0,
    status: "not_started" as const,
  }));

  return (
    <TestsAndCourses
      cards={cards.ok ? cards.data : fallback}
      guestpointEnrolled={Boolean(badge.data?.guestpoint_badge)}
      trust={trust.ok ? trust.data : emptyTrust}
      notice={cards.ok ? null : cards.error}
    />
  );
}
