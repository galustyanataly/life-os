import Dexie, { type Table } from "dexie";

export type EntryStatus = "active" | "paused" | "done";

export interface SliceEntityRecord {
  id: string;
  slice_id: string;
  contour_slug: string;
  title: string;
  notes: string;
  status: EntryStatus;
  meta?: Record<string, string | number | boolean>;
  updated_at: string;
  deleted_at?: string;
}

export interface ActionJournalEntry {
  id?: number;
  contour_slug: string;
  action: "create" | "update" | "delete" | "restore";
  entity_id: string;
  before_json: string;
  after_json: string;
  created_at: string;
}

export interface OutboxQueueItem {
  id?: number;
  contour_slug: string;
  entity_id: string;
  op: "upsert" | "delete";
  payload_hash: string;
  status: "pending" | "synced" | "failed";
  created_at: string;
}

class LifeOsDexieStore extends Dexie {
  slice_entities!: Table<SliceEntityRecord, string>;
  system_action_journal!: Table<ActionJournalEntry, number>;
  system_outbox_queue!: Table<OutboxQueueItem, number>;

  constructor() {
    super("LifeOSDatabase");
    this.version(4).stores({
      slice_entities: "id, slice_id, contour_slug, status, updated_at, deleted_at",
      system_action_journal: "++id, contour_slug, entity_id, created_at",
      system_outbox_queue: "++id, contour_slug, status, created_at",
    });
  }
}

export const lifeOsDb = new LifeOsDexieStore();

export function hashPayload(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export async function listContourEntities(slug: string): Promise<SliceEntityRecord[]> {
  const rows = await lifeOsDb.slice_entities.where("contour_slug").equals(slug).toArray();
  return rows.filter((r) => !r.deleted_at).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function replaceContourEntities(
  slug: string,
  prevRows: SliceEntityRecord[],
  nextRows: SliceEntityRecord[],
  action: ActionJournalEntry["action"],
  targetId: string,
): Promise<void> {
  const now = new Date().toISOString();
  const beforeJson = JSON.stringify(prevRows);
  const afterJson = JSON.stringify(nextRows);
  await lifeOsDb.transaction(
    "rw",
    lifeOsDb.slice_entities,
    lifeOsDb.system_action_journal,
    lifeOsDb.system_outbox_queue,
    async () => {
      const existingIds = new Set(prevRows.map((r) => r.id));
      const nextIds = new Set(nextRows.map((r) => r.id));
      for (const id of existingIds) {
        if (!nextIds.has(id)) {
          await lifeOsDb.slice_entities.delete(id);
          await lifeOsDb.system_outbox_queue.add({
            contour_slug: slug,
            entity_id: id,
            op: "delete",
            payload_hash: hashPayload(id),
            status: "pending",
            created_at: now,
          });
        }
      }
      for (const row of nextRows) {
        await lifeOsDb.slice_entities.put(row);
      }
      await lifeOsDb.system_action_journal.add({
        contour_slug: slug,
        action,
        entity_id: targetId,
        before_json: beforeJson,
        after_json: afterJson,
        created_at: now,
      });
      const target = nextRows.find((r) => r.id === targetId);
      if (target) {
        await lifeOsDb.system_outbox_queue.add({
          contour_slug: slug,
          entity_id: target.id,
          op: "upsert",
          payload_hash: hashPayload(JSON.stringify(target)),
          status: "pending",
          created_at: now,
        });
      }
    },
  );
}
