import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireSession } from "@/lib/auth/session";
import { digitsOnly } from "@/lib/abr";

export const PROFILE_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type OwnerRow = {
  id: string;
  abn: string | null;
  motel_name: string;
  suburb: string | null;
  full_name: string;
  email: string;
  kyb_status: string;
};

export async function requireOwner(managerId?: string) {
  const session = await requireSession();
  if (!session) return { ok: false as const, error: "Sign in to continue." };

  if (managerId && !PROFILE_ID_RE.test(managerId)) {
    return { ok: false as const, error: "That manager could not be found." };
  }

  const signup = await session.supabase
    .from("signups")
    .select("role")
    .eq("email", session.email)
    .eq("role", "owner")
    .maybeSingle();

  if (signup.error || !signup.data) {
    return { ok: false as const, error: "Sign up as a Motel Owner to continue." };
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (error) {
    console.error("Owner admin client failed:", error);
    return { ok: false as const, error: "Supabase is not configured." };
  }

  const ownerResult = await admin
    .from("owner_profiles")
    .select("id, abn, motel_name, suburb, full_name, email, kyb_status")
    .eq("user_id", session.userId)
    .maybeSingle();

  if (ownerResult.error) {
    console.error("Owner profile read failed:", ownerResult.error.message);
    return { ok: false as const, error: "Could not load your motel profile." };
  }

  const owner = ownerResult.data as OwnerRow | null;
  if (!owner) {
    return {
      ok: false as const,
      error: "Save your motel name and ABN before continuing.",
    };
  }

  if (managerId && (await ownerBlocked(admin, owner.abn, managerId))) {
    return {
      ok: false as const,
      error: "This manager is not available to your ABN.",
    };
  }

  return { ok: true as const, session, admin, owner };
}

async function ownerBlocked(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  ownerAbn: string | null,
  managerId: string,
) {
  const abn = digitsOnly(ownerAbn ?? "");
  if (!abn) return false;

  const blocks = await admin
    .from("manager_blocklists")
    .select("blocked_abn")
    .eq("manager_id", managerId);

  if (blocks.error) {
    console.error("Blocklist read failed:", blocks.error.message);
    return true;
  }

  return (blocks.data ?? []).some(
    (row) => digitsOnly(row.blocked_abn ?? "") === abn,
  );
}

export async function contactUnlocked(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  managerId: string,
  ownerId: string,
) {
  const [profile, approved] = await Promise.all([
    admin
      .from("manager_profiles")
      .select("id, visibility, email, full_name")
      .eq("id", managerId)
      .maybeSingle(),
    admin
      .from("unmask_requests")
      .select("id")
      .eq("manager_id", managerId)
      .eq("owner_id", ownerId)
      .eq("status", "approved")
      .maybeSingle(),
  ]);

  if (profile.error || !profile.data) return { unlocked: false, profile: null };
  const unlocked =
    profile.data.visibility === "public" || Boolean(approved.data);
  return { unlocked, profile: profile.data };
}
