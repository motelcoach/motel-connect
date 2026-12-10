import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupHero } from "@/components/landing/SignupHero";
import { readOwnRoles } from "@/lib/auth/routing";
import { getAuthenticatedEmail } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Motel Owner Signup | Motel Connect",
  description:
    "Hire a motel manager you can trust. Browse manager profiles, watch short interview videos, and match on your booking system.",
};

export default async function MotelOwnerPage() {
  const email = await getAuthenticatedEmail();
  if (email) {
    const access = await readOwnRoles(email);
    if (access.known && access.roles.includes("owner")) {
      redirect("/motel-owner/browse");
    }
  }

  return (
    <SignupHero
      role="owner"
      headline={
        <>
          Hire a motel manager you can{" "}
          <span className="font-display font-normal text-[#d4a017] italic">
            trust
          </span>
          .
        </>
      }
      ticks={[
        "Browse manager profiles",
        "Watch short interview videos",
        "Match based on your booking system",
        "Past Motel Owner References",
      ]}
    />
  );
}
