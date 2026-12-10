import type { Metadata } from "next";
import { getManagerProgress } from "@/app/actions/manager-next-steps";
import { listMatchingOpenings } from "@/app/actions/openings";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { JobsPanel } from "@/components/manager/JobsPanel";

export const metadata: Metadata = {
  title: "Available jobs | Motel Connect",
  description: "Roles motel owners have posted.",
};

export default async function ManagerJobsPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Available jobs"
        body="Sign up as a Motel Manager first to see roles motel owners have posted."
      />
    );
  }

  const [openings, progress] = await Promise.all([
    listMatchingOpenings(),
    getManagerProgress(email),
  ]);

  return (
    <JobsPanel
      openings={openings.ok ? openings.data : []}
      verified={progress.ok && progress.data.vettingStatus === "vetted"}
    />
  );
}
