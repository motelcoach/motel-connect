"use server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isFirstManagerRole } from "@/lib/first-role";
import type { ManagerExperienceEntry, ReferenceStatus } from "@/lib/types";
import { checkVerificationSms, sendVerificationSms } from "@/lib/twilio";

const TOKEN_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type VouchView = {
  ownerName: string;
  motelName: string;
  managerName: string;
  managerFirstName: string;
  firstRole: boolean;
  genericEmail: boolean;
  status: ReferenceStatus;
};

export type VouchSubmitResult =
  | { ok: true; confirmed: boolean }
  | { ok: false; error: string; needsSms?: boolean; devCode?: boolean };

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || "This manager";
}

async function loadReference(token: string) {
  if (!TOKEN_RE.test(token)) return null;
  const admin = createSupabaseAdminClient();
  const reference = await admin
    .from("manager_references")
    .select(
      "id, manager_email, owner_name, owner_email, owner_phone, motel_name, status, is_generic_email, reference_track",
    )
    .eq("token", token)
    .maybeSingle();

  if (reference.error || !reference.data) return null;

  const profile = await admin
    .from("manager_profiles")
    .select("full_name, experience_entries")
    .eq("email", reference.data.manager_email)
    .maybeSingle();

  const firstRole =
    reference.data.reference_track === "first_role_stepping_up" ||
    (reference.data.reference_track == null &&
      isFirstManagerRole(
        (profile.data?.experience_entries as ManagerExperienceEntry[]) ?? [],
      ));

  return {
    admin,
    reference: reference.data,
    managerName: profile.data?.full_name ?? "This manager",
    firstRole,
  };
}

export async function getVouch(token: string): Promise<VouchView | null> {
  const loaded = await loadReference(token);
  if (!loaded) return null;

  return {
    ownerName: loaded.reference.owner_name,
    motelName: loaded.reference.motel_name,
    managerName: loaded.managerName,
    managerFirstName: firstName(loaded.managerName),
    firstRole: loaded.firstRole,
    genericEmail: Boolean(loaded.reference.is_generic_email),
    status: loaded.reference.status,
  };
}

export async function sendVouchSms(
  token: string,
): Promise<{ ok: true; devCode: boolean } | { ok: false; error: string }> {
  const loaded = await loadReference(token);
  if (!loaded) return { ok: false, error: "This reference link is not valid." };
  if (loaded.reference.status !== "pending") return { ok: true, devCode: false };
  if (!loaded.reference.is_generic_email) return { ok: true, devCode: false };
  if (!loaded.reference.owner_phone) {
    return { ok: false, error: "This reference has no mobile number for a text code." };
  }

  const sent = await sendVerificationSms(loaded.reference.owner_phone);
  if (!sent.ok) return sent;
  return { ok: true, devCode: sent.devMode };
}

export async function submitVouch(
  token: string,
  input: {
    division: string;
    rating: number;
    trust: string;
    smsCode?: string;
  },
): Promise<VouchSubmitResult> {
  const loaded = await loadReference(token);
  if (!loaded) return { ok: false, error: "This reference link is not valid." };
  if (loaded.reference.status !== "pending") return { ok: true, confirmed: loaded.reference.status === "confirmed" };

  const division = input.division.trim();
  const trust = input.trust.trim();
  const rating = Number(input.rating);
  if (!division || !trust || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Answer all three questions." };
  }

  let smsVerified = false;
  if (loaded.reference.is_generic_email) {
    const code = input.smsCode?.trim() ?? "";
    if (!/^\d{6}$/.test(code)) {
      return {
        ok: false,
        needsSms: true,
        error: "Enter the 6-digit text code before confirming.",
      };
    }
    if (!loaded.reference.owner_phone) {
      return { ok: false, error: "This reference has no mobile number for a text code." };
    }
    const approved = await checkVerificationSms(loaded.reference.owner_phone, code);
    if (!approved) {
      return { ok: false, needsSms: true, error: "That text code was not accepted." };
    }
    smsVerified = true;
  }

  const { error } = await loaded.admin
    .from("manager_references")
    .update({
      q_multi_division: division,
      q_financial_rating: rating,
      q_week_off_trust: trust,
      sms_otp_verified: smsVerified,
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("token", token)
    .eq("status", "pending");

  if (error) {
    console.error("Vouch confirm failed:", error.message);
    return { ok: false, error: "Could not save your reference." };
  }

  const scored = await loaded.admin.rpc("refresh_vouch_score", {
    target_email: loaded.reference.manager_email,
  });
  if (scored.error) {
    console.error("Vouch score refresh failed:", scored.error.message);
  }

  return { ok: true, confirmed: true };
}

export async function declineVouch(
  token: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const loaded = await loadReference(token);
  if (!loaded) return { ok: false, error: "This reference link is not valid." };
  if (loaded.reference.status !== "pending") return { ok: true };

  const { error } = await loaded.admin
    .from("manager_references")
    .update({
      status: "declined",
      updated_at: new Date().toISOString(),
    })
    .eq("token", token)
    .eq("status", "pending");

  if (error) return { ok: false, error: "Could not save your response." };
  return { ok: true };
}
