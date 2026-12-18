import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const requireSession = cache(async function requireSession() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  const email = data.user?.email?.trim().toLowerCase();

  if (error || !email) return null;

  return { supabase, email, userId: data.user.id };
});

export async function getAuthenticatedEmail() {
  const session = await requireSession();
  return session?.email ?? null;
}
