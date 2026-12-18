import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  attachAcquisitionCode,
  destinationForEmail,
  preferredRoleFromCookie,
} from "@/lib/auth/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES = new Set<EmailOtpType>([
  "magiclink",
  "email",
  "signup",
  "invite",
  "recovery",
  "email_change",
]);

function loginError(request: Request) {
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("token") ?? "").trim();
  const tokenHash = String(form.get("token_hash") ?? "").trim();
  const type = String(form.get("type") ?? "");
  const next = String(form.get("next") ?? "");

  if (!OTP_TYPES.has(type as EmailOtpType) || (!token && !tokenHash)) {
    return loginError(request);
  }

  const supabase = await createSupabaseServerClient();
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

  if (!verified) return loginError(request);

  const { data, error: userError } = await supabase.auth.getUser();
  const signedInEmail = data.user?.email?.trim().toLowerCase();
  if (userError || !signedInEmail) return loginError(request);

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

  return NextResponse.redirect(new URL(destination, request.url));
}
