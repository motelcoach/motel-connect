import { getAuthenticatedEmail } from "@/lib/auth/session";
import { readOwnRoles } from "@/lib/auth/routing";
import type { SignupRole } from "@/lib/types";

export async function emailForRole(role: SignupRole) {
  const email = await getAuthenticatedEmail();
  if (!email) return null;

  const access = await readOwnRoles(email);
  if (access.known && !access.roles.includes(role)) return null;

  return email;
}
