"use server";

import { emailForRole } from "@/lib/auth/guard";
import {
  AU_STATES,
  isSpecialistHelps,
  isSpecialistPractice,
  type SpecialistProfile,
} from "@/lib/specialists";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SpecialistResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function cleanAbn(value: string) {
  return value.replace(/\s+/g, "");
}

function missingTable(message: string) {
  return /specialist_profiles|schema cache|relation/i.test(message);
}

export async function getSpecialistProfile(): Promise<
  SpecialistResult<SpecialistProfile | null>
> {
  const email = await emailForRole("specialist");
  if (!email) return { ok: false, error: "Sign in as a specialist first." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("specialist_profiles")
    .select("practice, business_name, abn, states, helps, summary")
    .eq("email", email)
    .maybeSingle();

  if (error) {
    if (missingTable(error.message)) {
      return {
        ok: false,
        error:
          "Specialist profiles are not in the database yet. Run migration 023 in the Supabase SQL editor.",
      };
    }
    return { ok: false, error: "Could not load your practice." };
  }

  if (!data || !isSpecialistPractice(data.practice) || !isSpecialistHelps(data.helps)) {
    return { ok: true, data: null };
  }

  return {
    ok: true,
    data: {
      practice: data.practice,
      businessName: data.business_name ?? "",
      abn: data.abn ?? "",
      states: Array.isArray(data.states) ? data.states : [],
      helps: data.helps,
      summary: data.summary ?? "",
    },
  };
}

export async function saveSpecialistProfile(
  input: SpecialistProfile,
): Promise<SpecialistResult<SpecialistProfile>> {
  const email = await emailForRole("specialist");
  if (!email) return { ok: false, error: "Sign in as a specialist first." };

  const businessName = input.businessName.trim();
  const summary = input.summary.trim();
  const abn = cleanAbn(input.abn);
  const states = input.states.filter((state) =>
    (AU_STATES as readonly string[]).includes(state),
  );

  if (!isSpecialistPractice(input.practice)) {
    return { ok: false, error: "Choose the practice you offer." };
  }
  if (!isSpecialistHelps(input.helps)) {
    return { ok: false, error: "Choose who you work with." };
  }
  if (businessName.length < 2) {
    return { ok: false, error: "Enter your business name." };
  }
  if (abn && !/^\d{11}$/.test(abn)) {
    return { ok: false, error: "An ABN is 11 digits." };
  }
  if (summary.length > 400) {
    return { ok: false, error: "Keep the note under 400 characters." };
  }

  const row = {
    email,
    practice: input.practice,
    business_name: businessName,
    abn: abn || null,
    states,
    helps: input.helps,
    summary: summary || null,
    updated_at: new Date().toISOString(),
  };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("specialist_profiles")
    .upsert(row, { onConflict: "email" });

  if (error) {
    if (missingTable(error.message)) {
      return {
        ok: false,
        error:
          "Specialist profiles are not in the database yet. Run migration 023 in the Supabase SQL editor.",
      };
    }
    console.error("Specialist profile save failed:", error.message);
    return { ok: false, error: "Could not save your practice. Try again." };
  }

  return {
    ok: true,
    data: {
      practice: input.practice,
      businessName,
      abn,
      states,
      helps: input.helps,
      summary,
    },
  };
}
