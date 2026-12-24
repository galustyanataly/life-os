import {
  lifeOsDb,
  replaceContourEntities,
  type ActionJournalEntry,
  type SliceEntityRecord,
} from "./dexie-bridge";

export async function listRecentJournalEntries(
  contourSlug?: string,
  limit = 10,
): Promise<ActionJournalEntry[]> {
  const rows = contourSlug
    ? await lifeOsDb.system_action_journal.where("contour_slug").equals(contourSlug).toArray()
    : await lifeOsDb.system_action_journal.toArray();
  return rows.sort((a, b) => (b.id ?? 0) - (a.id ?? 0)).slice(0, limit);
}

export async function restoreFromJournalEntry(entry: ActionJournalEntry): Promise<number> {
  const parsed = JSON.parse(entry.before_json) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Invalid journal snapshot payload");
  }
  const restoredRows = parsed as SliceEntityRecord[];
  const currentRows = await lifeOsDb.slice_entities
    .where("contour_slug")
    .equals(entry.contour_slug)
    .toArray();
  await replaceContourEntities(
    entry.contour_slug,
    currentRows,
    restoredRows,
    "restore",
    restoredRows[0]?.id ?? entry.entity_id,
  );
  return restoredRows.length;
}
