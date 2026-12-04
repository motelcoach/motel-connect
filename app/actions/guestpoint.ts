"use server";

import { siteOrigin } from "@/lib/auth/magic-link";
import { requireSession } from "@/lib/auth/session";
import { grantGuestpointBadge } from "@/lib/guestpoint";
import type { ActionResult } from "@/lib/types";

const GUESTPOINT_CENTS = 4900;

export async function enrolGuestpoint(): Promise<
  ActionResult<{ mode: "checkout" | "enrolled"; url?: string }>
> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const profile = await session.supabase
    .from("manager_profiles")
    .select("id, guestpoint_badge")
    .eq("email", session.email)
    .maybeSingle();

  if (profile.error || !profile.data) {
    return {
      ok: false,
      error:
        profile.error && /guestpoint_badge|schema cache/i.test(profile.error.message)
          ? "Run migration 014_profile_photo_and_guestpoint.sql in Supabase, then try again."
          : profile.error
            ? "Could not open your profile."
            : "Finish your profile before enrolling.",
    };
  }

  if (profile.data.guestpoint_badge) {
    return { ok: true, data: { mode: "enrolled" } };
  }

  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) {
    const granted = await grantGuestpointBadge(profile.data.id);
    if (!granted.ok) return granted;
    return { ok: true, data: { mode: "enrolled" } };
  }

  const origin = await siteOrigin();
  const body = new URLSearchParams({
    mode: "payment",
    success_url: `${origin}/motel-manager/tests-and-courses/guestpoint-course?enrolled=1`,
    cancel_url: `${origin}/motel-manager/tests-and-courses/guestpoint-course`,
    customer_email: session.email,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "aud",
    "line_items[0][price_data][unit_amount]": String(GUESTPOINT_CENTS),
    "line_items[0][price_data][product_data][name]": "GuestPoint desk briefing",
    "line_items[0][price_data][product_data][description]":
      "GuestPoint badge on your Motel Connect profile",
    "metadata[purpose]": "guestpoint",
    "metadata[manager_id]": profile.data.id,
  });

  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
      cache: "no-store",
    });
    const payload = (await response.json()) as {
      url?: string;
      error?: { message?: string };
    };
    if (!response.ok || !payload.url) {
      console.error("GuestPoint checkout failed:", payload.error?.message);
      return { ok: false, error: "Payment could not start." };
    }
    return { ok: true, data: { mode: "checkout", url: payload.url } };
  } catch (error) {
    console.error("GuestPoint checkout failed:", error);
    return { ok: false, error: "Payment did not respond." };
  }
}
