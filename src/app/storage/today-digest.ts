import { lifeOsDb, type SliceEntityRecord } from "./dexie-bridge";

export interface TodayDigest {
  totalEntities: number;
  activeCount: number;
  doneCount: number;
  todayKcal: number;
  recentActive: SliceEntityRecord[];
}

export async function getTodayDigest(limit = 5): Promise<TodayDigest> {
  const all = await lifeOsDb.slice_entities.toArray();
  const todayPrefix = new Date().toISOString().slice(0, 10);
  let totalEntities = 0;
  let activeCount = 0;
  let doneCount = 0;
  let todayKcal = 0;
  const activeRows: SliceEntityRecord[] = [];

  for (const row of all) {
    if (row.deleted_at) continue;
    totalEntities += 1;
    if (row.status === "active") {
      activeCount += 1;
      activeRows.push(row);
    } else if (row.status === "done") {
      doneCount += 1;
    }
    if (
      row.contour_slug === "nutrition" &&
      row.updated_at.startsWith(todayPrefix) &&
      typeof row.meta?.kcal === "number" &&
      Number.isFinite(row.meta.kcal)
    ) {
      todayKcal += row.meta.kcal;
    }
  }

  const recentActive = activeRows
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, limit);

  return { totalEntities, activeCount, doneCount, todayKcal, recentActive };
}
