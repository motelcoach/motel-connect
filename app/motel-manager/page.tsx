import type { Metadata } from "next";
import { SignupHero } from "@/components/landing/SignupHero";

export const metadata: Metadata = {
  title: "Motel Manager Signup | Motel Connect",
  description:
    "Build your motel manager profile. Be public if you are available now, or private if you are working and looking quietly.",
};

export default function MotelManagerPage() {
  return (
    <SignupHero
      role="manager"
      headline="Find your next motel management role."
      subheadline="Fill out your profile to showcase your experience and unique capabilities to Motel Owners."
      ticks={[
        "For experienced managers, couples, and first-time step-ups",
        "Permanent, Couple and Relief Management Roles",
        "Matched with Motel Owners",
        "Suitable for Motel Managers of all skill levels",
      ]}
    />
  );
}
