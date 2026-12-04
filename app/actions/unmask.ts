"use server";

import { siteOrigin } from "@/lib/auth/magic-link";
import { requireOwner } from "@/lib/owner-access";
import { sendUnmaskEmail } from "@/lib/resend";
import type { ActionResult, UnmaskStatus } from "@/lib/types";

const ROLES = new Set(["Permanent", "Relief", "Couple"]);

export async function requestUnmask(input: {
  managerId: string;
  roleOffered: string;
}): Promise<ActionResult<{ status: UnmaskStatus }>> {
  const roleOffered = input.roleOffered.trim();
  if (!ROLES.has(roleOffered)) {
    return { ok: false, error: "Choose Permanent, Relief, or Couple." };
  }

  const access = await requireOwner(input.managerId);
  if (!access.ok) return access;

  const { session, admin, owner } = access;
  const existing = await session.supabase
    .from("unmask_requests")
    .select("id, status")
    .eq("manager_id", input.managerId)
    .eq("owner_id", owner.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing.error) {
    console.error("Unmask lookup failed:", existing.error.message);
    return { ok: false, error: "Could not send the unlock request." };
  }

  if (existing.data?.status === "pending" || existing.data?.status === "approved") {
    return { ok: true, data: { status: existing.data.status } };
  }

  const inserted = await session.supabase
    .from("unmask_requests")
    .insert({
      manager_id: input.managerId,
      owner_id: owner.id,
      role_offered: roleOffered,
      status: "pending",
    })
    .select("id")
    .single();

  if (inserted.error) {
    console.error("Unmask insert failed:", inserted.error.message);
    return { ok: false, error: "Could not send the unlock request." };
  }

  const manager = await admin
    .from("manager_profiles")
    .select("email")
    .eq("id", input.managerId)
    .maybeSingle();

  if (manager.data?.email) {
    const origin = await siteOrigin();
    const mailed = await sendUnmaskEmail({
      to: manager.data.email,
      motelName: owner.motel_name,
      roleOffered,
      url: `${origin}/motel-manager/matching`,
    });
    if (!mailed.ok) {
      console.error("Unlock email failed:", mailed.error);
    }
  }

  return { ok: true, data: { status: "pending" } };
}
