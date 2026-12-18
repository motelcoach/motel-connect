import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  attachAcquisitionCode,
  destinationForEmail,
  preferredRoleFromCookie,
} from "@/lib/auth/routing";
import { getSupabaseEnv } from "@/lib/supabase/env";

const OTP_TYPES = new Set<EmailOtpType>([
  "magiclink",
  "email",
  "signup",
  "invite",
  "recovery",
  "email_change",
]);

type PendingCookie = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

function requestCookies(request: Request) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .flatMap((part) => {
      const [name, ...rest] = part.trim().split("=");
      if (!name) return [];
      return [{ name, value: decodeURIComponent(rest.join("=")) }];
    }) ?? [];
}

export async function POST(request: Request) {
  const pending: PendingCookie[] = [];
  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return requestCookies(request);
      },
      setAll(cookiesToSet) {
        pending.push(...cookiesToSet);
      },
    },
  });

  function redirectTo(path: string) {
    const response = NextResponse.redirect(new URL(path, request.url), 303);
    for (const cookie of pending) {
      response.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return response;
  }

  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("token") ?? "").trim();
  const tokenHash = String(form.get("token_hash") ?? "").trim();
  const type = String(form.get("type") ?? "");
  const next = String(form.get("next") ?? "");

  if (!OTP_TYPES.has(type as EmailOtpType) || (!token && !tokenHash)) {
    return redirectTo("/login?error=link");
  }

  const attempts = [type as EmailOtpType];
  const alternate = type === "magiclink" ? "email" : type === "email" ? "magiclink" : null;
  if (alternate) attempts.push(alternate);

  let verified = false;
  for (const attempt of attempts) {
    const result = token
      ? await supabase.auth.verifyOtp({
          email,
          token,
          type: attempt,
        })
      : await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: attempt,
        });
    if (!result.error) {
      verified = true;
      break;
    }
    console.error("Login token verify failed:", result.error.message);
  }

  if (!verified) return redirectTo("/login?error=link");

  const { data, error: userError } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();
  if (userError || !signedInEmail) return redirectTo("/login?error=link");

  const preferred = await preferredRoleFromCookie();
  const safeNext =
    next.startsWith("/motel-owner/") &&
    !next.startsWith("//") &&
    !next.includes("\\") &&
    !next.includes("://")
      ? next
      : null;
  const destination = safeNext ?? (await destinationForEmail(signedInEmail, preferred));
  const role = destination.startsWith("/motel-owner")
    ? "owner"
    : destination.startsWith("/motel-specialist")
      ? "specialist"
      : "manager";

  if (!destination.startsWith("/login")) {
    await attachAcquisitionCode(signedInEmail, role);
  }

  return redirectTo(destination);
}
