import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignupHero } from "@/components/landing/SignupHero";
import { destinationForEmail, readOwnRoles } from "@/lib/auth/routing";
import { getAuthenticatedEmail } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Motel Manager Signup | Motel Connect",
  description:
    "Build your professional profile as a motel manager, apply for roles and receive requests from owners for available roles.",
};

export default async function MotelManagerPage() {
  const email = await getAuthenticatedEmail();
  if (email) {
    const access = await readOwnRoles(email);
    if (access.known && access.roles.includes("manager")) {
      redirect(await destinationForEmail(email, "manager"));
    }
  }

  return (
    <SignupHero
      role="manager"
      headline="Find your next motel management role."
      subheadline="Build your professional profile as a motel manager, apply for roles and receive requests from owners for available roles."
      ticks={[
        "Free to Join",
        "Permanent, Couple and Relief Management Roles",
        "Matched with Motel Owners",
        "Suitable for Managers of all Levels",
      ]}
    />
  );
}
