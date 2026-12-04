import type { Metadata } from "next";
import { SignupHero } from "@/components/landing/SignupHero";

export const metadata: Metadata = {
  title: "Motel Owner Signup | Motel Connect",
  description:
    "Browse motel manager profiles free. Connect with Verified managers when you are ready to hire.",
};

export default function MotelOwnerPage() {
  return (
    <SignupHero
      role="owner"
      headline="Hire a motel manager you can trust."
      subheadline="Browse profiles free. Connect with Verified managers once you've watched their short intro video, checked their booking-software skills, and seen a confirmed owner reference."
      ticks={[
        "Browse manager & couple profiles for free",
        "Watch a short intro & guest-problem video before you call",
        "Checked on motel booking software + past employer reference",
        "Verified owners: your first role listing and your first recruitment are free",
      ]}
    />
  );
}
