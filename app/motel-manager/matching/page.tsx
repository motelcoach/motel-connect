import type { Metadata } from "next";
import {
  getManagerProgress,
  getMatchingPreferences,
} from "@/app/actions/manager-next-steps";
import { getManagerProfile } from "@/app/actions/manager-profile";
import { listMatchingOpenings } from "@/app/actions/openings";
import {
  isAbnReady,
  residenceNeedFromProfile,
} from "@/lib/recruitment";
import { listUnmaskRequests } from "@/app/actions/trust";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { MatchingPanel } from "@/components/manager/MatchingPanel";

export const metadata: Metadata = {
  title: "Owner Matching | Motel Connect",
};

export default async function ManagerMatchingPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Your locations and roles"
        body="Sign up as a Motel Manager first to set your preferred locations and roles."
      />
    );
  }

  const [matching, progress, requests, openings, profile] = await Promise.all([
    getMatchingPreferences(email),
    getManagerProgress(email),
    listUnmaskRequests(),
    listMatchingOpenings(),
    getManagerProfile(email),
  ]);
  const saved = profile.ok ? profile.profile : null;

  const canGoLive =
    progress.ok &&
    progress.data.confirmedReferences > 0 &&
    (progress.data.pmsTestsPassed > 0 ||
      progress.data.capabilityTestsCompleted > 0);

  return (
    <MatchingPanel
      email={email}
      initialMatching={matching.ok ? matching.data : null}
      canGoLive={canGoLive}
      requests={requests.ok ? requests.data : []}
      openings={openings.ok ? openings.data : []}
      verified={progress.ok && progress.data.vettingStatus === "vetted"}
      recruitment={{
        residence: residenceNeedFromProfile({
          liveIn: saved?.live_in_required,
          minBedrooms: saved?.min_bedrooms_needed,
        }),
        abnReady: isAbnReady(saved?.abn_work_ready ?? "")
          ? saved?.abn_work_ready ?? "yes_have_abn"
          : "yes_have_abn",
        channels: saved?.channel_managers_known ?? [],
        handsOnCleaning: saved?.comfortable_hands_on_cleaning ?? true,
        cooking: saved?.comfortable_cooking_fb ?? false,
      }}
      openAustraliaWide={saved?.open_australia_wide === true}
      preferredStates={saved?.preferred_states ?? []}
    />
  );
}
