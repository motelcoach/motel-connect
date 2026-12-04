import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { serviceRoleConfigured } from "@/lib/supabase/env";

function ownedPath(userId: string, path: string | null | undefined) {
  const clean = path?.trim().replace(/^\/+/, "") ?? "";
  if (!clean || clean.includes("..") || clean.includes("\\")) return null;
  if (!clean.startsWith(`${userId}/`)) return null;
  return clean;
}

export async function deleteReplacedVideo(
  userId: string,
  bucket: "interview-videos" | "crisis-videos",
  previousPath: string | null | undefined,
  nextPath: string,
) {
  const previous = ownedPath(userId, previousPath);
  if (!previous || previous === nextPath || !serviceRoleConfigured()) return;

  try {
    const admin = createSupabaseAdminClient();
    const removed = await admin.storage.from(bucket).remove([previous]);
    if (removed.error) {
      console.error("Replaced video delete failed:", removed.error.message);
    }
  } catch (error) {
    console.error("Replaced video delete failed:", error);
  }
}
