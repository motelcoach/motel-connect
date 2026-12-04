import type { Metadata } from "next";
import { listManagersForOwners } from "@/app/actions/manager-next-steps";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { OwnerBrowse } from "@/components/owner/OwnerBrowse";

export const metadata: Metadata = {
  title: "Browse Managers | Motel Connect",
  description:
    "Browse new manager profiles free. Connect with Verified managers when you hire.",
};

export default async function OwnerBrowsePage() {
  const email = await emailForRole("owner");

  if (!email) {
    return (
      <EmailGate
        role="owner"
        title="Browse as a Motel Owner"
        body="Sign up as a Motel Owner first to browse manager profiles for free."
      />
    );
  }

  const managers = await listManagersForOwners();

  return (
    <OwnerBrowse
      ownerEmail={email}
      managers={managers.ok ? managers.data : []}
    />
  );
}
