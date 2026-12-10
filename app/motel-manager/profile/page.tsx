import type { Metadata } from "next";
import Link from "next/link";
import { listApprovedBookingSoftware } from "@/app/actions/booking-software";
import {
  getManagerProgress,
  getMatchingPreferences,
} from "@/app/actions/manager-next-steps";
import { getManagerProfile } from "@/app/actions/manager-profile";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { ManagerProfileView } from "@/components/manager/ManagerProfileView";

export const metadata: Metadata = {
  title: "Manager Profile | Motel Connect",
  description: "Your Motel Connect manager profile.",
};

export default async function ManagerProfilePage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="View your profile"
        body="Sign in and finish your details to see how motel owners view your profile."
      />
    );
  }

  const [result, progress, approvedSoftware, matching] = await Promise.all([
    getManagerProfile(email),
    getManagerProgress(email),
    listApprovedBookingSoftware(),
    getMatchingPreferences(email),
  ]);

  if (!result.ok) {
    return (
      <section className="sky-canvas flex min-h-[100svh] items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-emerald-100 bg-white shadow-[0_12px_40px_-15px_rgba(6,44,30,0.08)] p-8 text-center">
          <h1 className="font-serif text-3xl font-medium text-slate-900">
            Profile not found
          </h1>
          <p className="mt-3 text-lg text-slate-600">{result.error}</p>
          <Link
            href="/motel-manager/onboarding"
            className="mt-6 inline-flex rounded-xl bg-emerald-800 px-5 py-3 text-lg font-semibold text-white hover:bg-emerald-700"
          >
            Finish your details
          </Link>
        </div>
      </section>
    );
  }

  let avatarUrl: string | null = null;
  if (result.profile.avatar_path) {
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();
    const signed = await supabase.storage
      .from("profile-photos")
      .createSignedUrl(result.profile.avatar_path, 60 * 60);
    avatarUrl = signed.data?.signedUrl ?? null;
  }

  return (
    <ManagerProfileView
      profile={result.profile}
      progress={progress.ok ? progress.data : null}
      avatarUrl={avatarUrl}
      approvedSoftware={approvedSoftware}
      matching={matching.ok ? matching.data : null}
      canGoLive={
        progress.ok &&
        progress.data.confirmedReferences > 0 &&
        (progress.data.pmsTestsPassed > 0 ||
          progress.data.capabilityTestsCompleted > 0)
      }
    />
  );
}
