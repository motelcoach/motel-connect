import "server-only";
import { corridorBySlug } from "@/lib/corridors";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type CorridorStats = {
  total: number;
  vetted: number;
  firstRole: number;
  couple: number;
  relief: number;
};

export async function getCorridorStats(
  slug: string,
): Promise<CorridorStats | null> {
  const corridor = corridorBySlug(slug);
  if (!corridor) return null;

  const empty: CorridorStats = {
    total: 0,
    vetted: 0,
    firstRole: 0,
    couple: 0,
    relief: 0,
  };

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("owner_manager_directory")
      .select(
        "location, vetting_status, first_role, seeking_couple, seeking_relief",
      );

    if (error || !data) {
      console.error("Corridor counts failed:", error?.message);
      return empty;
    }

    const matched = data.filter((row) =>
      corridor.matches(row.location ?? ""),
    );

    return {
      total: matched.length,
      vetted: matched.filter((row) => row.vetting_status === "vetted").length,
      firstRole: matched.filter((row) => row.first_role).length,
      couple: matched.filter((row) => row.seeking_couple).length,
      relief: matched.filter((row) => row.seeking_relief).length,
    };
  } catch (error) {
    console.error("Corridor counts failed:", error);
    return empty;
  }
}
