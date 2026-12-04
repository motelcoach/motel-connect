"use server";

import { contactUnlocked, requireOwner } from "@/lib/owner-access";
import { recordPlacement } from "@/lib/placements";

export type CheckoutResult =
  | { ok: true; mode: "checkout"; url: string }
  | { ok: true; mode: "simulated" }
  | { ok: false; error: string };

export async function startPlacementCheckout(
  managerId: string,
): Promise<CheckoutResult> {
  const access = await requireOwner(managerId);
  if (!access.ok) return access;

  const { admin, owner } = access;
  const visibility = await contactUnlocked(admin, managerId, owner.id);
  if (!visibility.profile) {
    return { ok: false, error: "That manager could not be found." };
  }
  if (!visibility.unlocked) {
    return {
      ok: false,
      error: "Contact has to be unlocked before you confirm a hire.",
    };
  }

  const existing = await admin
    .from("placements")
    .select("id")
    .eq("owner_id", owner.id)
    .eq("manager_id", managerId)
    .eq("status", "paid")
    .maybeSingle();

  if (existing.data) {
    return { ok: false, error: "This placement is already active." };
  }

  const saved = await recordPlacement({
    managerId,
    ownerId: owner.id,
    stripeSessionId: `free-${crypto.randomUUID()}`,
    amountAud: 0,
  });
  if (!saved.ok) return saved;
  return { ok: true, mode: "simulated" };
}
