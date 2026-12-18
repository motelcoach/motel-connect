import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ACQUISITION_COOKIE, isAcquisitionCode } from "@/lib/auth/acquisition";
import { getSupabaseEnv } from "@/lib/supabase/env";

function hasAuthCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some((cookie) => cookie.name.includes("-auth-token"));
}

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  return atob(padded);
}

function sessionExpiry(raw: string) {
  try {
    const json = raw.startsWith("base64-")
      ? decodeBase64Url(raw.slice("base64-".length))
      : raw;
    const parsed = JSON.parse(json) as { expires_at?: unknown };
    return typeof parsed.expires_at === "number" ? parsed.expires_at : null;
  } catch {
    return null;
  }
}

function sessionStillFresh(request: NextRequest) {
  const names = request.cookies
    .getAll()
    .map((cookie) => cookie.name)
    .filter((name) => /-auth-token(?:\.\d+)?$/.test(name));
  const bases = new Set(names.map((name) => name.replace(/\.\d+$/, "")));

  for (const base of bases) {
    const direct = request.cookies.get(base)?.value;
    let raw = direct ?? "";
    if (!raw) {
      const parts: string[] = [];
      for (let index = 0; ; index += 1) {
        const chunk = request.cookies.get(`${base}.${index}`)?.value;
        if (!chunk) break;
        parts.push(chunk);
      }
      raw = parts.join("");
    }
    const expiresAt = sessionExpiry(raw);
    if (!expiresAt) return false;
    return expiresAt * 1000 - Date.now() > 90_000;
  }

  return false;
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Refresh a session only when one exists. Anonymous pages were waiting on
  // Supabase before any HTML could be sent.
  if (hasAuthCookie(request) && !sessionStillFresh(request)) {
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
