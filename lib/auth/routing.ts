import { cookies } from "next/headers";
import { cache } from "react";
import { ACQUISITION_COOKIE, isAcquisitionCode, ROLE_COOKIE } from "@/lib/auth/acquisition";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SignupRole } from "@/lib/types";

type SignupRow = {
  role: SignupRole;
  created_at: string;
};

function isRole(value: string | null | undefined): value is SignupRole {
  return value === "manager" || value === "owner" || value === "specialist";
}

const readSignupRows = cache(async function readSignupRows(
  email: string,
): Promise<SignupRow[] | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("signups")
      .select("role, created_at")
      .eq("email", email)
      .order("created_at", { ascending: false });

    if (!error && data && data.length > 0) return data as SignupRow[];
  } catch {
    // Fall through to the service-role read when the user client cannot see rows.
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("signups")
      .select("role, created_at")
      .eq("email", email)
      .order("created_at", { ascending: false });

    if (error || !data) return null;
    return data as SignupRow[];
  } catch {
    return null;
  }
});

export async function readOwnRoles(email: string) {
  const rows = await readSignupRows(email);
  if (!rows) return { known: false as const, roles: [] as SignupRole[] };
  return {
    known: true as const,
    roles: rows.map((row) => row.role),
  };
}

export async function destinationForEmail(
  email: string,
  preferred?: string | null,
) {
  const rows = await readSignupRows(email);
  const roles = rows?.map((row) => row.role) ?? [];
  const role =
    rows === null && isRole(preferred)
      ? preferred
      : isRole(preferred) && roles.includes(preferred)
        ? preferred
        : roles[0];

  if (!role) return "/login?error=role";
  if (role === "owner") return "/motel-owner/browse";
  if (role === "specialist") return "/motel-specialist/profile";

  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from("manager_profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  return profile ? "/motel-manager/hub" : "/motel-manager/onboarding";
}

export async function attachAcquisitionCode(email: string, role: SignupRole) {
  const cookieStore = await cookies();
  const code = cookieStore.get(ACQUISITION_COOKIE)?.value;
  if (!code || !isAcquisitionCode(code)) return;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("signups")
    .update({ acquisition_code: code })
    .eq("email", email)
    .eq("role", role);

  if (error) {
    try {
      const admin = createSupabaseAdminClient();
      await admin
        .from("signups")
        .update({ acquisition_code: code })
        .eq("email", email)
        .eq("role", role);
    } catch {
      // Column or service role may not be ready yet. Signup itself still stands.
    }
  }

  if (role !== "manager") return;

  const profile = await supabase
    .from("manager_profiles")
    .update({ acquisition_code: code })
    .eq("email", email);

  if (!profile.error) return;

  try {
    const admin = createSupabaseAdminClient();
    await admin
      .from("manager_profiles")
      .update({ acquisition_code: code })
      .eq("email", email);
  } catch {
    // The profile may not exist until onboarding. The signup row still has the code.
  }
}

export async function preferredRoleFromCookie() {
  const cookieStore = await cookies();
  const value = cookieStore.get(ROLE_COOKIE)?.value;
  return isRole(value) ? value : null;
}
