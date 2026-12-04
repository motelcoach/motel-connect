import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PROFILE_ID_RE } from "@/lib/owner-access";

const PAID_PLACEMENT_CENTS = 49900;
const FREE_PLACEMENT_CENTS = 0;

export async function recordPlacement(input: {
  managerId: string;
  ownerId: string;
  stripeSessionId: string | null;
  amountAud?: number;
}) {
  if (!PROFILE_ID_RE.test(input.managerId) || !PROFILE_ID_RE.test(input.ownerId)) {
    return { ok: false as const, error: "The hire could not be matched." };
  }

  const amount = input.amountAud ?? FREE_PLACEMENT_CENTS;
  if (amount !== FREE_PLACEMENT_CENTS && amount !== PAID_PLACEMENT_CENTS) {
    return { ok: false as const, error: "That recruitment fee is not available." };
  }

  const admin = createSupabaseAdminClient();

  if (input.stripeSessionId) {
    const existing = await admin
      .from("placements")
      .select("id")
      .eq("stripe_session_id", input.stripeSessionId)
      .maybeSingle();
    if (existing.data) return { ok: true as const, id: existing.data.id };
  }

  const hiredAt = new Date();
  const expires = new Date(hiredAt);
  expires.setUTCDate(expires.getUTCDate() + 90);

  const inserted = await admin
    .from("placements")
    .insert({
      manager_id: input.managerId,
      owner_id: input.ownerId,
      stripe_session_id: input.stripeSessionId,
      amount_aud: amount,
      status: "paid",
      hired_at: hiredAt.toISOString(),
      guarantee_expires_at: expires.toISOString(),
    })
    .select("id")
    .single();

  if (inserted.error || !inserted.data) {
    console.error("Placement insert failed:", inserted.error?.message);
    return { ok: false as const, error: "The placement could not be saved." };
  }

  return { ok: true as const, id: inserted.data.id };
}
