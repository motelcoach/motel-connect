import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupHero } from "@/components/landing/SignupHero";
import { getAuthenticatedEmail } from "@/lib/auth/session";
import { readOwnRoles } from "@/lib/auth/routing";

export const metadata: Metadata = {
  title: "Specialist Signup | Motel Connect",
  description:
    "We connect motel owners and operators to trusted advisors and providers that know the industry and come recommended from motel owners.",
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
      headline={
        <>
          We connect motel owners and operators to{" "}
          <span className="font-display text-[#d4a017] italic">trusted</span>{" "}
          advisors and providers that know the industry and come recommended
          from motel owners.
        </>
      }
    />
  );
}
