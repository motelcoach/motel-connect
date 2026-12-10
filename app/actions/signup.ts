"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACQUISITION_COOKIE, isAcquisitionCode } from "@/lib/auth/acquisition";
import {
  devBypassEnabled,
  finishDevSession,
  magicLinkFailureMessage,
  rememberRole,
  sendMagicLink,
} from "@/lib/auth/magic-link";
import { readOwnRoles } from "@/lib/auth/routing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CreateSignupInput, SignupResult, SignupRole } from "@/lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function persistSignup(email: string, role: SignupRole) {
  const cookieStore = await cookies();
  const acquisition = cookieStore.get(ACQUISITION_COOKIE)?.value;
  const acquisitionCode =
    acquisition && isAcquisitionCode(acquisition) ? acquisition : null;

  const supabase = await createSupabaseServerClient();
  const row = {
    email,
    role,
    acquisition_code: acquisitionCode,
  };

  let { error } = await supabase
    .from("signups")
    .upsert(row, { onConflict: "email,role" });

  if (error && acquisitionCode && /acquisition_code/i.test(error.message)) {
    ({ error } = await supabase
      .from("signups")
      .upsert({ email, role }, { onConflict: "email,role" }));
  }

  if (error) {
    const inserted = await supabase.from("signups").insert({ email, role });
    if (inserted.error && inserted.error.code !== "23505") {
      console.error("Signup insert failed:", inserted.error.message);
      return false;
    }
  }

  return true;
}

export async function createSignup(
  input: CreateSignupInput,
): Promise<SignupResult> {
  const email = input.email.trim().toLowerCase();
  const role = input.role;

  if (!email || !EMAIL_RE.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  if (role !== "manager" && role !== "owner" && role !== "specialist") {
    return { ok: false, error: "Invalid signup role." };
  }

  try {
    const access = await readOwnRoles(email);
    if (access.known && access.roles.length > 0) {
      return {
        ok: false,
        error: access.roles.includes(role)
          ? "This email already has a membership. Use Login to open your account."
          : "This email already has a membership. A second account type needs a different email.",
      };
    }

    const saved = await persistSignup(email, role);
    if (!saved) {
      return {
        ok: false,
        error:
          role === "specialist"
            ? "Specialist signup is not switched on in the database yet. Run migration 023 in the Supabase SQL editor, then try again."
            : "Something went wrong. Please try again in a moment.",
      };
    }

    await rememberRole(role);

    if (devBypassEnabled()) {
      const destination = await finishDevSession(email, role);
      redirect(destination);
    }

    const sent = await sendMagicLink(email);
    if (!sent.ok) {
      return {
        ok: false,
        error: magicLinkFailureMessage(sent.error),
      };
    }

    return {
      ok: true,
      signup: {
        id: "created",
        email,
        role,
        created_at: new Date().toISOString(),
      },
      mode: "otp",
      devUrl: sent.devUrl,
      emailed: sent.emailed,
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    console.error("Signup failed:", error);
    const message = error instanceof Error ? error.message : "";
    if (message.includes("SUPABASE_SECRET_KEY") || message.includes("local session")) {
      return {
        ok: false,
        error:
          "Dev bypass needs SUPABASE_SECRET_KEY. Or turn NEXT_PUBLIC_DEV_BYPASS_AUTH off and use the magic link inbox.",
      };
    }
    return {
      ok: false,
      error:
        "Supabase is not configured yet. Add your project keys to .env.local.",
    };
  }
}
