import { lifeOsDb, type SliceEntityRecord } from "./dexie-bridge";

export async function getContourCounts(): Promise<Record<string, number>> {
  const all = await lifeOsDb.slice_entities.toArray();
  const counts: Record<string, number> = {};
  for (const row of all) {
    if (row.deleted_at) continue;
    counts[row.contour_slug] = (counts[row.contour_slug] ?? 0) + 1;
  }
  return counts;
}

export async function searchAllEntities(query: string, limit = 20): Promise<SliceEntityRecord[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const all = await lifeOsDb.slice_entities.toArray();
  return all
    .filter(
      (row) =>
        !row.deleted_at &&
        (row.title.toLowerCase().includes(q) || row.notes.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, limit);
}
