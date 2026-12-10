import type { Metadata } from "next";
import { listUnmaskRequests } from "@/app/actions/trust";
import { emailForRole } from "@/lib/auth/guard";
import { EmailGate } from "@/components/manager/EmailGate";
import { MessagesPanel } from "@/components/manager/MessagesPanel";

export const metadata: Metadata = {
  title: "Messages | Motel Connect",
  description: "Owner requests to see your contact details.",
};

export default async function ManagerMessagesPage() {
  const email = await emailForRole("manager");

  if (!email) {
    return (
      <EmailGate
        role="manager"
        title="Messages"
        body="Sign up as a Motel Manager first to read owner requests."
      />
    );
  }

  const requests = await listUnmaskRequests();

  return <MessagesPanel requests={requests.ok ? requests.data : []} />;
}
