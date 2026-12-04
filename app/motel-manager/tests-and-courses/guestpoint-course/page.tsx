import type { Metadata } from "next";
import { emailForRole } from "@/lib/auth/guard";
import { requireSession } from "@/lib/auth/session";
import { EmailGate } from "@/components/manager/EmailGate";
import { GuestpointCourse } from "@/components/manager/GuestpointCourse";

export const metadata: Metadata = {
  title: "GuestPoint | Motel Connect",
  description:
    "A $49 GuestPoint desk briefing and a badge motel owners can see on your profile.",
};

export default async function GuestpointCoursePage() {
  const email = await emailForRole("manager");
  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="GuestPoint"
        body="Sign in as a motel manager to take the GuestPoint briefing and add the badge to your profile."
      />
    );
  }

  const session = await requireSession();
  const profile = session
    ? await session.supabase
        .from("manager_profiles")
        .select("guestpoint_badge")
        .eq("email", session.email)
        .maybeSingle()
    : { data: null };

  return <GuestpointCourse enrolled={Boolean(profile.data?.guestpoint_badge)} />;
}
