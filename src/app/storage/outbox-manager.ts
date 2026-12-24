import { lifeOsDb, type OutboxQueueItem } from "./dexie-bridge";

export interface OutboxSummary {
  pending: number;
  failed: number;
  synced: number;
  dedupedEntities: number;
}

export async function getOutboxSummary(): Promise<OutboxSummary> {
  const all = await lifeOsDb.system_outbox_queue.toArray();
  let pending = 0;
  let failed = 0;
  let synced = 0;
  const activeIds = new Set<string>();
  for (const item of all) {
    if (item.status === "pending") {
      pending += 1;
      activeIds.add(item.entity_id);
    } else if (item.status === "failed") {
      failed += 1;
      activeIds.add(item.entity_id);
    } else {
      synced += 1;
    }
  }
  return { pending, failed, synced, dedupedEntities: activeIds.size };
}

export async function compactAndMarkSynced(): Promise<number> {
  const all = await lifeOsDb.system_outbox_queue.toArray();
  const toUpdate = all.filter((item) => item.status !== "synced" && typeof item.id === "number");
  const seenEntityOps = new Set<string>();
  const idsToDelete: number[] = [];
  const idsToSync: number[] = [];

  // Keep only the latest pending/failed op per contour+entity, drop stale duplicates
  const sorted = [...toUpdate].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  for (const item of sorted) {
    const key = `${item.contour_slug}:${item.entity_id}`;
    if (seenEntityOps.has(key)) {
      idsToDelete.push(item.id!);
    } else {
      seenEntityOps.add(key);
      idsToSync.push(item.id!);
    }
  }

  await lifeOsDb.transaction("rw", lifeOsDb.system_outbox_queue, async () => {
    if (idsToDelete.length > 0) {
      await lifeOsDb.system_outbox_queue.bulkDelete(idsToDelete);
    }
    for (const id of idsToSync) {
      await lifeOsDb.system_outbox_queue.update(id, { status: "synced" });
    }
  });
  return idsToSync.length;
}

export async function retryFailedOutbox(): Promise<number> {
  const failed = await lifeOsDb.system_outbox_queue.where("status").equals("failed").toArray();
  await lifeOsDb.transaction("rw", lifeOsDb.system_outbox_queue, async () => {
    for (const item of failed) {
      if (typeof item.id === "number") {
        await lifeOsDb.system_outbox_queue.update(item.id, { status: "pending" });
      }
    }
  });
  return failed.length;
}

export async function listRecentOutbox(limit = 20): Promise<OutboxQueueItem[]> {
  const all = await lifeOsDb.system_outbox_queue.toArray();
  return all.sort((a, b) => (b.id ?? 0) - (a.id ?? 0)).slice(0, limit);
}
