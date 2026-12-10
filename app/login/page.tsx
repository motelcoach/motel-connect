import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginHero } from "@/components/landing/LoginHero";
import { destinationForEmail } from "@/lib/auth/routing";
import { getAuthenticatedEmail } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Login | Motel Connect",
  description: "Email yourself a private Motel Connect login link.",
};

type PageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const email = await getAuthenticatedEmail();

  if (email) {
    const destination = await destinationForEmail(email, null);
    if (!destination.startsWith("/login")) redirect(destination);
  }

  const error =
    params.error === "link"
      ? "That link has expired. Enter your email for a new one."
      : params.error === "role"
        ? "No membership for that email. Request membership first."
        : null;

  return <LoginHero initialError={error} />;
}
