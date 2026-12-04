import type { Metadata } from "next";
import { getManagerProgress } from "@/app/actions/manager-next-steps";
import { getManagerProfile } from "@/app/actions/manager-profile";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { ManagerHub } from "@/components/manager/ManagerHub";

export const metadata: Metadata = {
  title: "Manager Hub | Motel Connect",
  description: "Your manager profile, references, tests and courses, and intro video.",
};

export default async function ManagerHubPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Your manager profile & steps"
        body="Sign up as a Motel Manager first, then continue into your next steps."
      />
    );
  }

  const [progress, profile] = await Promise.all([
    getManagerProgress(email),
    getManagerProfile(email),
  ]);

  return (
    <ManagerHub
      shareSlug={
        profile.ok ? profile.profile.id : null
      }
      isPublic={profile.ok && profile.profile.visibility === "public"}
      progress={
        progress.ok
          ? progress.data
          : {
              profileComplete: false,
              referencesCount: 0,
              confirmedReferences: 0,
              pmsTestsPassed: 0,
              capabilityTestsCompleted: 0,
              matchingStatus: null,
              vettingStatus: "unvetted",
              firstRole: false,
              crisisVideoComplete: false,
              paygUploaded: false,
              acicUploaded: false,
              stripeIdentityStatus: "unverified",
              pendingUnmaskRequests: 0,
              interviewResponseCount: 0,
              interviewCompleted: false,
            }
      }
    />
  );
}
