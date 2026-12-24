import { lifeOsDb, type EntryStatus, type SliceEntityRecord } from "./dexie-bridge";

export interface FullDatabaseExport {
  format: "life-os-db-v1";
  exported_at: string;
  entities: SliceEntityRecord[];
}

export async function exportAllEntitiesJson(): Promise<string> {
  const all = await lifeOsDb.slice_entities.toArray();
  const active = all.filter((row) => !row.deleted_at);
  const payload: FullDatabaseExport = {
    format: "life-os-db-v1",
    exported_at: new Date().toISOString(),
    entities: active,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importAllEntitiesJson(rawJson: string): Promise<number> {
  const parsed = JSON.parse(rawJson) as unknown;
  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as Record<string, unknown>).entities)
      ? ((parsed as Record<string, unknown>).entities as unknown[])
      : null;
  if (!list) {
    throw new Error("Invalid Life OS database backup format");
  }

  const now = new Date().toISOString();
  const normalized: SliceEntityRecord[] = list.map((item, idx) => {
    const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const slug =
      typeof obj.contour_slug === "string" && obj.contour_slug.trim()
        ? obj.contour_slug.trim()
        : "time-actions";
    const statusVal: EntryStatus =
      obj.status === "done" || obj.status === "paused" ? obj.status : "active";
    const rawMeta =
      obj.meta && typeof obj.meta === "object" && !Array.isArray(obj.meta)
        ? (obj.meta as Record<string, string | number | boolean>)
        : undefined;
    return {
      id: typeof obj.id === "string" && obj.id ? obj.id : `${slug}-imp-${Date.now()}-${idx}`,
      slice_id: slug,
      contour_slug: slug,
      title:
        typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : `Запись ${idx + 1}`,
      notes: typeof obj.notes === "string" ? obj.notes : "",
      status: statusVal,
      ...(rawMeta ? { meta: rawMeta } : {}),
      updated_at: typeof obj.updated_at === "string" ? obj.updated_at : now,
    };
  });

  await lifeOsDb.transaction(
    "rw",
    lifeOsDb.slice_entities,
    lifeOsDb.system_outbox_queue,
    async () => {
      if (normalized.length > 0) {
        await lifeOsDb.slice_entities.bulkPut(normalized);
        await lifeOsDb.system_outbox_queue.add({
          contour_slug: "system",
          entity_id: `import-${Date.now()}`,
          op: "upsert",
          payload_hash: String(normalized.length),
          status: "pending",
          created_at: now,
        });
      }
    },
  );

  return normalized.length;
}

export async function archiveDoneEntities(): Promise<number> {
  const all = await lifeOsDb.slice_entities.toArray();
  const doneRows = all.filter((row) => !row.deleted_at && row.status === "done");
  if (doneRows.length === 0) return 0;
  const now = new Date().toISOString();
  await lifeOsDb.transaction(
    "rw",
    lifeOsDb.slice_entities,
    lifeOsDb.system_outbox_queue,
    async () => {
      for (const row of doneRows) {
        await lifeOsDb.slice_entities.update(row.id, { deleted_at: now, updated_at: now });
        await lifeOsDb.system_outbox_queue.add({
          contour_slug: row.contour_slug,
          entity_id: row.id,
          op: "delete",
          payload_hash: now,
          status: "pending",
          created_at: now,
        });
      }
    },
  );
  return doneRows.length;
}
