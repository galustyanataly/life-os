import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { lifeOsDb } from "../../src/app/storage/dexie-bridge";
import {
  compactAndMarkSynced,
  getOutboxSummary,
  retryFailedOutbox,
} from "../../src/app/storage/outbox-manager";

describe("Stage 19 Outbox Manager", () => {
  it("deduplicates duplicates and retries failed items", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    const now = new Date().toISOString();
    await lifeOsDb.system_outbox_queue.bulkAdd([
      {
        contour_slug: "nutrition",
        entity_id: "e1",
        op: "upsert",
        payload_hash: "a",
        status: "failed",
        created_at: now,
      },
      {
        contour_slug: "nutrition",
        entity_id: "e1",
        op: "upsert",
        payload_hash: "b",
        status: "pending",
        created_at: now,
      },
    ]);
    const before = await getOutboxSummary();
    expect(before.pending).toBe(1);
    expect(before.failed).toBe(1);
    const retried = await retryFailedOutbox();
    expect(retried).toBe(1);
    const synced = await compactAndMarkSynced();
    expect(synced).toBe(1);
    const after = await getOutboxSummary();
    expect(after.pending).toBe(0);
    expect(after.synced).toBe(1);
  });
});
