import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupHero } from "@/components/landing/SignupHero";
import { getAuthenticatedEmail } from "@/lib/auth/session";
import { readOwnRoles } from "@/lib/auth/routing";

export const metadata: Metadata = {
  title: "Specialist Signup | Motel Connect",
  description:
    "Accounts, motel brokers, finance brokers, coaches, PMS providers and channel managers. Work directly with motel owners and managers.",
};

export default async function MotelSpecialistPage() {
  const email = await getAuthenticatedEmail();
  if (email) {
    const access = await readOwnRoles(email);
    if (access.known && access.roles.includes("specialist")) {
      redirect("/motel-specialist/profile");
    }
  }

  return (
    <SignupHero
      role="specialist"
      headline="Work directly with motel owners and managers."
      subheadline="Join as accounts, a motel broker, a finance broker, a revenue manager, a coach, a PMS provider, or a channel manager."
      ticks={[
        "Motel brokers help buy and sell the property",
        "Finance brokers arrange the lending",
        "PMS providers and channel managers support the booking desk",
        "Your details stay off manager profiles and intro videos",
      ]}
    />
  );
}
