import type { Metadata } from "next";
import { listApprovedBookingSoftware } from "@/app/actions/booking-software";
import {
  getBlockedEmployers,
  getManagerProfile,
} from "@/app/actions/manager-profile";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { ManagerOnboarding } from "@/components/manager/ManagerOnboarding";

export const metadata: Metadata = {
  title: "Manager Onboarding | Motel Connect",
  description: "Build your Motel Connect manager profile.",
};

export default async function ManagerOnboardingPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Start with your email"
        body="Sign up as a Motel Manager first, then we'll build your profile."
      />
    );
  }

  const [existing, approvedSoftware] = await Promise.all([
    getManagerProfile(),
    listApprovedBookingSoftware(),
  ]);
  const blocked = existing.ok
    ? await getBlockedEmployers(existing.profile.id)
    : [];

  let avatarUrl: string | null = null;
  if (existing.ok && existing.profile.avatar_path) {
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();
    const signed = await supabase.storage
      .from("profile-photos")
      .createSignedUrl(existing.profile.avatar_path, 60 * 60);
    avatarUrl = signed.data?.signedUrl ?? null;
  }

  return (
    <ManagerOnboarding
      key={existing.ok ? existing.profile.updated_at : "new"}
      email={email}
      initialProfile={existing.ok ? existing.profile : null}
      initialBlockedEmployers={blocked}
      initialAvatarUrl={avatarUrl}
      approvedSoftware={approvedSoftware}
    />
  );
}
