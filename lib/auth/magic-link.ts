import { cookies, headers } from "next/headers";
import { ROLE_COOKIE } from "@/lib/auth/acquisition";
import { destinationForEmail } from "@/lib/auth/routing";
import { resendConfigured, sendLoginEmail } from "@/lib/resend";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { serviceRoleConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SignupRole } from "@/lib/types";

export type MagicLinkDelivery =
  | { ok: true; devUrl?: string; emailed: boolean }
  | { ok: false; error: string };

export function devBypassEnabled() {
  return process.env.NEXT_PUBLIC_DEV_BYPASS_AUTH === "true";
}

const LOCAL_ORIGIN = "http://localhost:3000";

export async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";

  if (!host) return LOCAL_ORIGIN;
  return `${proto}://${host}`;
}

export async function authRedirectOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (process.env.NODE_ENV === "development") {
    if (configured && /localhost|127\.0\.0\.1/.test(configured)) return configured;
    return LOCAL_ORIGIN;
  }
  if (configured) return configured;
  return siteOrigin();
}

export function emailRateLimited(message: string) {
  return /email rate limit exceeded/i.test(message);
}

export function magicLinkFailureMessage(message: string) {
  if (emailRateLimited(message)) {
    return "Supabase's built-in mailer has hit its hourly cap. Try again in about an hour.";
  }
  if (/only request this after/i.test(message)) {
    return "Check your inbox for the sign-in link. You can request another one in a minute.";
  }
  return "Could not send the login link. Try again in a moment.";
}

export async function rememberRole(role: SignupRole) {
  const cookieStore = await cookies();
  cookieStore.set(ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
  });
}

function confirmPage(redirectTo: string) {
  return redirectTo.replace(/\/auth\/callback$/, "/auth/confirm");
}

function loginConfirmUrl(input: {
  redirectTo: string;
  email: string;
  emailOtp?: string;
  tokenHash: string;
  verificationType: string;
  next?: string;
}) {
  const params = new URLSearchParams({
    type: input.verificationType,
  });
  if (input.emailOtp) {
    params.set("email", input.email);
    params.set("token", input.emailOtp);
  } else {
    params.set("token_hash", input.tokenHash);
  }
  if (input.next) params.set("next", input.next);
  return `${confirmPage(input.redirectTo)}?${params.toString()}`;
}

function devLoginFallback(email: string, loginUrl: string): MagicLinkDelivery {
  console.info(`Login link for ${email}: ${loginUrl}`);
  return { ok: true, devUrl: loginUrl, emailed: false };
}

async function loginUrlFromAdmin(email: string, redirectTo: string) {
  const admin = createSupabaseAdminClient();
  const linked = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
    options: { redirectTo },
  });
  const tokenHash = linked.data?.properties?.hashed_token;
  const emailOtp = linked.data?.properties?.email_otp;
  const verificationType = linked.data?.properties?.verification_type || "magiclink";
  if (linked.error || !tokenHash) {
    return {
      ok: false as const,
      error: linked.error?.message ?? "Could not create a login link.",
    };
  }

  const loginUrl = loginConfirmUrl({
    redirectTo,
    email,
    emailOtp,
    tokenHash,
    verificationType,
  });
  return { ok: true as const, loginUrl };
}

export async function ownerBrowseMagicLink(email: string) {
  const redirectTo = `${await authRedirectOrigin()}/auth/callback`;
  const admin = createSupabaseAdminClient();
  const linked = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
    options: { redirectTo },
  });
  const tokenHash = linked.data?.properties?.hashed_token;
  const emailOtp = linked.data?.properties?.email_otp;
  const verificationType = linked.data?.properties?.verification_type || "magiclink";
  const userId = linked.data.user?.id;
  if (linked.error || !tokenHash || !userId) {
    return {
      ok: false as const,
      error: linked.error?.message ?? "Could not create a login link.",
    };
  }
  const loginUrl = loginConfirmUrl({
    redirectTo,
    email,
    emailOtp,
    tokenHash,
    verificationType,
    next: "/motel-owner/browse",
  });
  return { ok: true as const, loginUrl, userId };
}

export async function sendMagicLink(email: string): Promise<MagicLinkDelivery> {
  const redirectTo = `${await authRedirectOrigin()}/auth/callback`;
  const dev = process.env.NODE_ENV === "development";

  // Admin link generation counts as a sent email in Supabase. Only do it when
  // we email that link ourselves. Falling through to signInWithOtp afterwards
  // makes the mailer refuse the message.
  if (serviceRoleConfigured() && (resendConfigured() || dev)) {
    try {
      const generated = await loginUrlFromAdmin(email, redirectTo);
      if (!generated.ok) {
        console.error("Admin login link failed:", generated.error);
        if (!dev) return { ok: false, error: generated.error };
      } else if (resendConfigured()) {
        const mailed = await sendLoginEmail({ to: email, url: generated.loginUrl });
        if (mailed.ok) return { ok: true, emailed: true };
        console.error("Login email failed:", mailed.error);
        if (dev) return devLoginFallback(email, generated.loginUrl);
        return { ok: false, error: mailed.error };
      } else {
        return devLoginFallback(email, generated.loginUrl);
      }
    } catch (error) {
      console.error("Admin login link failed:", error);
      if (!dev) {
        return {
          ok: false,
          error: "Could not send the login link. Try again in a moment.",
        };
      }
    }
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: redirectTo,
      shouldCreateUser: true,
    },
  });

  if (!error) return { ok: true, emailed: true };

  console.error("Magic link failed:", error.message, "redirect:", redirectTo);
  return { ok: false, error: error.message };
}

export async function establishDevSession(email: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });

  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) {
    throw new Error(error?.message ?? "Could not create a local session.");
  }

  const supabase = await createSupabaseServerClient();
  const verified = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });

  if (verified.error) {
    throw new Error(verified.error.message);
  }
}

export async function finishDevSession(email: string, role: SignupRole) {
  await establishDevSession(email);
  return destinationForEmail(email, role);
}
