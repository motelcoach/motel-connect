import "server-only";
import { requireSession } from "@/lib/auth/session";

export function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string) {
  return adminEmails().includes(email.trim().toLowerCase());
}

export async function requireAdmin() {
  const session = await requireSession();
  if (!session || !isAdminEmail(session.email)) return null;
  return session;
}
