"use server";

import { redirect } from "next/navigation";
import {
  devBypassEnabled,
  finishDevSession,
  magicLinkFailureMessage,
  rememberRole,
  sendMagicLink,
} from "@/lib/auth/magic-link";
import { readOwnRoles } from "@/lib/auth/routing";
import type { SignupRole } from "@/lib/types";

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
