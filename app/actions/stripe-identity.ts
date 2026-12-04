"use server";

import { siteOrigin } from "@/lib/auth/magic-link";
import { requireSession } from "@/lib/auth/session";

export type StripeIdentityResult =
  | { ok: true; url: string }
  | { ok: false; error: string; unconfigured?: boolean };

export async function startStripeIdentity(): Promise<StripeIdentityResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) {
    return {
      ok: false,
      unconfigured: true,
      error:
        "Stripe Identity is not configured in this environment. Add STRIPE_SECRET_KEY when you are ready to verify.",
    };
  }

  const origin = await siteOrigin();
  const body = new URLSearchParams({
    type: "document",
    return_url: `${origin}/motel-manager/tests-and-courses`,
    "metadata[manager_email]": session.email,
  });

  try {
    const response = await fetch(
      "https://api.stripe.com/v1/identity/verification_sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
        cache: "no-store",
      },
    );
    const payload = (await response.json()) as {
      url?: string;
      error?: { message?: string };
    };

    if (!response.ok || !payload.url) {
      console.error(
        "Stripe Identity session failed:",
        payload.error?.message ?? response.status,
      );
      return {
        ok: false,
        error: "Stripe Identity could not start. Check the secret key and try again.",
      };
    }

    const { error } = await session.supabase
      .from("manager_profiles")
      .update({
        stripe_identity_status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("email", session.email);

    if (error) {
      console.error("Identity status update failed:", error.message);
    }

    return { ok: true, url: payload.url };
  } catch (error) {
    console.error("Stripe Identity request failed:", error);
    return { ok: false, error: "Stripe Identity did not respond." };
  }
}
