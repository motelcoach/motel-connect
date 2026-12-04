import { getPublicManager } from "@/lib/public-manager";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ shareSlug: string }> },
) {
  const { shareSlug } = await context.params;
  const card = await getPublicManager(shareSlug);
  if (!card?.isPublic || !card.avatarPath) {
    return new Response(null, { status: 404 });
  }

  const admin = createSupabaseAdminClient();
  const file = await admin.storage.from("profile-photos").download(card.avatarPath);
  if (file.error || !file.data) {
    return new Response(null, { status: 404 });
  }

  const path = card.avatarPath.toLowerCase();
  const type = path.endsWith(".png")
    ? "image/png"
    : path.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";

  return new Response(file.data, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
