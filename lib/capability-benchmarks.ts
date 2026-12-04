import type { CapabilityBenchmark } from "@/lib/types";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

function mapBenchmark(row: {
  slug: string;
  title: string;
  display_mode: string;
  relative_index: number | null;
  label: string;
}): CapabilityBenchmark {
  const mode =
    row.display_mode === "index" ||
    row.display_mode === "knowledgeable" ||
    row.display_mode === "benchmarking"
      ? row.display_mode
      : "not_taken";
  return {
    slug: row.slug,
    title: row.title,
    displayMode: mode,
    relativeIndex: mode === "index" ? row.relative_index : null,
    label: row.label,
  };
}

export async function loadCapabilityBenchmarks(
  admin: AdminClient,
  managerIds: string[],
): Promise<Map<string, CapabilityBenchmark[]>> {
  const map = new Map<string, CapabilityBenchmark[]>();
  if (managerIds.length === 0) return map;
  const results = await Promise.all(
    managerIds.map(async (id) => {
      const result = await admin.rpc("owner_capability_benchmarks", {
        target_manager_id: id,
      });
      return { id, result };
    }),
  );
  let logged = false;
  for (const { id, result } of results) {
    if (result.error) {
      if (!logged) {
        console.error("Capability benchmarks failed:", result.error.message);
        logged = true;
      }
      continue;
    }
    const rows = (result.data ?? []) as {
      slug: string;
      title: string;
      display_mode: string;
      relative_index: number | null;
      label: string;
    }[];
    map.set(id, rows.map(mapBenchmark));
  }
  return map;
}
