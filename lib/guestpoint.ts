import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { serviceRoleConfigured } from "@/lib/supabase/env";

export async function grantGuestpointBadge(managerId: string) {
  if (!serviceRoleConfigured()) {
    return { ok: false as const, error: "The badge could not be saved." };
  }

  const admin = createSupabaseAdminClient();
  const saved = await admin
    .from("manager_profiles")
    .update({ guestpoint_badge: true, updated_at: new Date().toISOString() })
    .eq("id", managerId);

  if (saved.error) {
    console.error("GuestPoint badge save failed:", saved.error.message);
    return {
      ok: false as const,
      error: /guestpoint_badge|schema cache/i.test(saved.error.message)
        ? "Run migration 014_profile_photo_and_guestpoint.sql in Supabase, then try again."
        : "The GuestPoint badge could not be saved.",
    };
  }

  return { ok: true as const };
}
