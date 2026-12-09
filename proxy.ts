import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ACQUISITION_COOKIE, isAcquisitionCode } from "@/lib/auth/acquisition";
import { getSupabaseEnv } from "@/lib/supabase/env";

function hasAuthCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some((cookie) => cookie.name.includes("-auth-token"));
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Refresh a session only when one exists. Anonymous pages were waiting on
  // Supabase before any HTML could be sent.
  if (hasAuthCookie(request)) {
    const { url, publishableKey } = getSupabaseEnv();
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    });

    await supabase.auth.getUser();
  }

  const trackingCode = request.nextUrl.searchParams.get("code");
  if (
    trackingCode &&
    isAcquisitionCode(trackingCode) &&
    !request.nextUrl.pathname.startsWith("/auth/callback")
  ) {
    supabaseResponse.cookies.set(ACQUISITION_COOKIE, trackingCode, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
