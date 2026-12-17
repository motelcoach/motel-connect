"use server";

import { redirect } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  devBypassEnabled,
  finishDevSession,
  magicLinkFailureMessage,
  rememberRole,
  sendMagicLink,
} from "@/lib/auth/magic-link";
import {
  attachAcquisitionCode,
  destinationForEmail,
  preferredRoleFromCookie,
  readOwnRoles,
} from "@/lib/auth/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SignupRole } from "@/lib/types";

const OTP_TYPES = new Set<EmailOtpType>([
  "magiclink",
  "email",
  "signup",
  "invite",
  "recovery",
  "email_change",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type MagicLinkResult =
  | { ok: true; mode: "otp"; devUrl?: string; emailed?: boolean }
  | { ok: false; error: string };

export async function requestMagicLink(input: {
  email: string;
}): Promise<MagicLinkResult> {
  const email = input.email.trim().toLowerCase();

  if (!email || !EMAIL_RE.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  const access = await readOwnRoles(email);
  if (access.known && access.roles.length === 0) {
    return {
      ok: false,
      error:
        "No membership for this email. Request membership first. Another account type needs a different email.",
    };
  }

  const role: SignupRole = access.roles[0] ?? "manager";
  if (access.roles[0]) {
    await rememberRole(access.roles[0]);
  }

  if (devBypassEnabled()) {
    let destination: string;
    try {
      destination = await finishDevSession(email, role);
    } catch (error) {
      console.error("Dev bypass failed:", error);
      return {
        ok: false,
        error:
          "Dev bypass needs SUPABASE_SECRET_KEY. Or turn NEXT_PUBLIC_DEV_BYPASS_AUTH off and use the magic link inbox.",
      };
    }
    redirect(destination);
  }

  const sent = await sendMagicLink(email);
  if (!sent.ok) {
    return { ok: false, error: magicLinkFailureMessage(sent.error) };
  }

  return { ok: true, mode: "otp", devUrl: sent.devUrl, emailed: sent.emailed };
}

export async function confirmMagicLink(formData: FormData) {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!tokenHash || !OTP_TYPES.has(type as EmailOtpType)) {
    redirect("/login?error=link");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    type: type as EmailOtpType,
    token_hash: tokenHash,
  });
  if (error) {
    console.error("Login token verify failed:", error.message);
    redirect("/login?error=link");
  }

  const { data, error: userError } = await supabase.auth.getUser();
  const email = data.user?.email?.trim().toLowerCase();
  if (userError || !email) redirect("/login?error=link");

  const preferred = await preferredRoleFromCookie();
  const safeNext =
    next.startsWith("/motel-owner/") &&
    !next.startsWith("//") &&
    !next.includes("\\") &&
    !next.includes("://")
      ? next
      : null;
  const destination = safeNext ?? (await destinationForEmail(email, preferred));
  const role = destination.startsWith("/motel-owner")
    ? "owner"
    : destination.startsWith("/motel-specialist")
      ? "specialist"
      : "manager";

  if (!destination.startsWith("/login")) {
    await attachAcquisitionCode(email, role);
  }

  redirect(destination);
}
