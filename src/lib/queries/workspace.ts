import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { WORKSPACE_TABLES, type WorkspaceCountMap } from "@/lib/workspace-tables";

/**
 * How many rows the signed-in account has in each workspace table. Row-level security limits every count to
 * the caller's own workspace; head-only requests return counts without reading any rows. A table that cannot
 * be counted is left out (and the page says the total is partial) rather than shown as zero.
 */
export async function getWorkspaceCounts(supabase: SupabaseClient<Database>): Promise<{ counts: WorkspaceCountMap; missing: string[] }> {
  const results = await Promise.all(
    WORKSPACE_TABLES.map(async (table) => {
      const { count, error } = await supabase.from(table).select("*", { count: "exact", head: true });
      return { table, count: error ? null : count ?? 0 };
    })
  );
  const counts: WorkspaceCountMap = {};
  const missing: string[] = [];
  for (const r of results) {
    if (r.count === null) missing.push(r.table);
    else counts[r.table] = r.count;
  }
  return { counts, missing };
}
