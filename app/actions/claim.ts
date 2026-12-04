"use server";

import { rememberRole, sendMagicLink } from "@/lib/auth/magic-link";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { digitsOnly, isValidAbn } from "@/lib/abr";

const TOKEN_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ClaimPrefill = {
  motelName: string;
  abn: string;
  fullName: string;
  email: string;
  phone: string;
};

export async function getClaimPrefill(token: string): Promise<ClaimPrefill | null> {
  if (!TOKEN_RE.test(token)) return null;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("manager_references")
    .select("owner_name, owner_email, owner_phone, motel_name, motel_abn, status")
    .eq("token", token)
    .maybeSingle();

  if (error || !data || data.status !== "confirmed") return null;

  return {
    motelName: data.motel_name,
    abn: data.motel_abn ?? "",
    fullName: data.owner_name,
    email: data.owner_email,
    phone: data.owner_phone ?? "",
  };
}

async function userIdForEmail(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  email: string,
) {
  const linked = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const userId = linked.data?.user?.id;
  if (linked.error || !userId) {
    throw new Error(linked.error?.message ?? "Could not open an owner account.");
  }
  return userId;
}

export async function claimMotelProfile(input: {
  token: string;
  motelName: string;
  abn: string;
  fullName: string;
  email: string;
  phone: string;
}): Promise<
  | { ok: true; emailed: boolean; devUrl?: string }
  | { ok: false; error: string }
> {
  if (!TOKEN_RE.test(input.token)) {
    return { ok: false, error: "This claim link is not valid." };
  }

  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const motelName = input.motelName.trim();
  const phone = input.phone.trim();
  const abn = digitsOnly(input.abn);

  if (!fullName || !motelName) {
    return { ok: false, error: "Name and motel name are required." };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (phone.replace(/\D/g, "").length < 8) {
    return { ok: false, error: "Enter a mobile number." };
  }
  if (!isValidAbn(abn)) {
    return { ok: false, error: "Enter a valid 11-digit ABN." };
  }

  try {
    const admin = createSupabaseAdminClient();
    const reference = await admin
      .from("manager_references")
      .select("id, status")
      .eq("token", input.token)
      .maybeSingle();

    if (reference.error || !reference.data || reference.data.status !== "confirmed") {
      return {
        ok: false,
        error:
          "Please submit the quick 3-question reference first, then claim this motel.",
      };
    }

    const userId = await userIdForEmail(admin, email);
    const existing = await admin
      .from("owner_profiles")
      .select("id, kyb_status, stripe_identity_status")
      .eq("user_id", userId)
      .maybeSingle();

    const saved = existing.data
      ? await admin
          .from("owner_profiles")
          .update({
            email,
            full_name: fullName,
            phone,
            motel_name: motelName,
            abn,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.data.id)
          .select("id, kyb_status")
          .single()
      : await admin
          .from("owner_profiles")
          .insert({
            user_id: userId,
            email,
            full_name: fullName,
            phone,
            motel_name: motelName,
            abn,
            kyb_status: "unverified",
            stripe_identity_status: "unverified",
          })
          .select("id, kyb_status")
          .single();

    if (saved.error || !saved.data) {
      console.error("Owner claim failed:", saved.error?.message);
      return { ok: false, error: "Could not save the motel profile." };
    }

    const signup = await admin.from("signups").upsert(
      { email, role: "owner" },
      { onConflict: "email,role" },
    );
    if (signup.error && signup.error.code !== "23505") {
      console.error("Owner signup row failed:", signup.error.message);
    }

    const weight =
      saved.data.kyb_status === "verified" ? { weight_multiplier: 2.5 } : {};
    const linked = await admin
      .from("manager_references")
      .update({
        claimed_owner_id: saved.data.id,
        ...weight,
        updated_at: new Date().toISOString(),
      })
      .eq("id", reference.data.id);

    if (linked.error) {
      console.error("Reference claim link failed:", linked.error.message);
      return { ok: false, error: "The motel profile was saved, but the reference could not be linked." };
    }

    await rememberRole("owner");
    const mailed = await sendMagicLink(email);
    return {
      ok: true,
      emailed: mailed.ok && mailed.emailed,
      devUrl: mailed.ok ? mailed.devUrl : undefined,
    };
  } catch (error) {
    console.error("Owner claim failed:", error);
    return { ok: false, error: "Could not claim this motel profile." };
  }
}
