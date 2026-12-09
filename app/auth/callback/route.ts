import { NextResponse } from "next/server";
import { attachAcquisitionCode, destinationForEmail, preferredRoleFromCookie } from "@/lib/auth/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { EmailOtpType } from "@supabase/supabase-js";

const OTP_TYPES = new Set<EmailOtpType>([
  "magiclink",
  "email",
  "signup",
  "invite",
  "recovery",
  "email_change",
]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const supabase = await createSupabaseServerClient();

  if (tokenHash && type && OTP_TYPES.has(type as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
      token_hash: tokenHash,
    });
    if (error) {
      console.error("Login token verify failed:", error.message);
      return NextResponse.redirect(new URL("/login?error=link", url.origin));
    }
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("Login code exchange failed:", error.message);
      return NextResponse.redirect(new URL("/login?error=link", url.origin));
    }
  } else {
    return NextResponse.redirect(new URL("/login?error=link", url.origin));
  }

  const { data, error } = await supabase.auth.getUser();
  const email = data.user?.email?.trim().toLowerCase();
  if (error || !email) {
    return NextResponse.redirect(new URL("/login?error=link", url.origin));
  }

  const preferred = await preferredRoleFromCookie();
  const next = url.searchParams.get("next");
  const safeNext =
    next &&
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

  return NextResponse.redirect(new URL(destination, url.origin));
}
