import type { Metadata } from "next";
import { listManagerReferences } from "@/app/actions/manager-next-steps";
import { resendConfigured } from "@/lib/resend";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { ReferencesPanel } from "@/components/manager/ReferencesPanel";

export const metadata: Metadata = {
  title: "Manager References | Motel Connect",
};

export default async function ManagerReferencesPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Add references"
        body="Sign up as a Motel Manager first to request former owner references."
      />
    );
  }

  const references = await listManagerReferences(email);

  return (
    <ReferencesPanel
      email={email}
      initialReferences={references.ok ? references.data : []}
      showDevVouchLink={
        process.env.NODE_ENV === "development" && !resendConfigured()
      }
    />
  );
}
