"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-access";
import { PROFILE_ID_RE } from "@/lib/owner-access";
import { requireSession } from "@/lib/auth/session";
import { PMS_OPTIONS } from "@/lib/recruitment";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { serviceRoleConfigured } from "@/lib/supabase/env";
import type { ActionResult } from "@/lib/types";

const BUILTIN = new Set(
  [
    ...PMS_OPTIONS,
    "PmsXpress",
    "RoomKey",
  ].map((name) => name.toLowerCase()),
);

function cleanName(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

function missingTable(message: string) {
  return /booking_software_requests|schema cache/i.test(message);
}

export async function listApprovedBookingSoftware() {
  if (!serviceRoleConfigured()) return [] as string[];
  try {
    const admin = createSupabaseAdminClient();
    const rows = await admin
      .from("booking_software_requests")
      .select("name")
      .eq("status", "approved")
      .order("name", { ascending: true });
    if (rows.error) return [];
    return (rows.data ?? [])
      .map((row) => String(row.name ?? "").trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function requestBookingSoftware(
  name: string,
): Promise<ActionResult<{ status: "pending" | "approved" }>> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Sign in to continue." };

  const software = cleanName(name);
  if (software.length < 2) {
    return { ok: false, error: "Enter the booking software name." };
  }
  if (BUILTIN.has(software.toLowerCase())) {
    return { ok: false, error: "That booking software is already on the list." };
  }

  const signup = await session.supabase
    .from("signups")
    .select("role")
    .eq("email", session.email)
    .eq("role", "owner")
    .maybeSingle();
  if (signup.error || !signup.data) {
    return { ok: false, error: "Sign in as a motel owner to request software." };
  }

  if (!serviceRoleConfigured()) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const admin = createSupabaseAdminClient();
  const existing = await admin
    .from("booking_software_requests")
    .select("id, status")
    .ilike("name", software)
    .maybeSingle();

  if (existing.error && missingTable(existing.error.message)) {
    return {
      ok: false,
      error:
        "Run migration 018_booking_software_requests.sql in Supabase, then try again.",
    };
  }
  if (existing.error) {
    console.error("Booking software lookup failed:", existing.error.message);
    return { ok: false, error: "Could not send that request." };
  }

  if (existing.data?.status === "approved") {
    return { ok: true, data: { status: "approved" } };
  }
  if (existing.data?.status === "pending") {
    return { ok: true, data: { status: "pending" } };
  }

  const saved = existing.data
    ? await admin
        .from("booking_software_requests")
        .update({
          name: software,
          requester_email: session.email,
          status: "pending",
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.data.id)
    : await admin.from("booking_software_requests").insert({
        name: software,
        requester_email: session.email,
        status: "pending",
      });

  if (saved.error) {
    console.error("Booking software request failed:", saved.error.message);
    return {
      ok: false,
      error: missingTable(saved.error.message)
        ? "Run migration 018_booking_software_requests.sql in Supabase, then try again."
        : "Could not send that request.",
    };
  }

  revalidatePath("/admin/verifications");
  return { ok: true, data: { status: "pending" } };
}

export async function decideBookingSoftware(input: {
  id: string;
  status: "approved" | "declined";
}): Promise<ActionResult<{ status: string }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "This review desk is limited to admins." };
  if (!PROFILE_ID_RE.test(input.id)) {
    return { ok: false, error: "That request could not be found." };
  }
  if (input.status !== "approved" && input.status !== "declined") {
    return { ok: false, error: "Choose approve or decline." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("booking_software_requests")
    .update({
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id);

  if (saved.error) {
    console.error("Booking software review failed:", saved.error.message);
    return { ok: false, error: "Could not update that request." };
  }

  revalidatePath("/admin/verifications");
  revalidatePath("/motel-manager/onboarding");
  revalidatePath("/motel-owner/kyb");
  revalidatePath("/motel-owner/openings");
  return { ok: true, data: { status: input.status } };
}
