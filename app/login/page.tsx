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

const ERRORS: Record<string, string> = {
  link: "That login link is invalid or has expired. Request a new one.",
  role: "We couldn't find a Motel Owner or Motel Manager signup for that email.",
};

export default async function LoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const email = await getAuthenticatedEmail();

  if (email) {
    const destination = await destinationForEmail(email, null);
    if (!destination.startsWith("/login")) redirect(destination);
  }

  return <LoginHero initialError={params.error ? ERRORS[params.error] ?? null : null} />;
}
