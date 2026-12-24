import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  lifeOsDb,
  replaceContourEntities,
  listContourEntities,
} from "../../src/app/storage/dexie-bridge";

describe("Stage 17 Dexie v4 Bridge", () => {
  it("persists entities, journal and outbox queue", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    const row = {
      id: "nut-1",
      slice_id: "nutrition",
      contour_slug: "nutrition",
      title: "Завтрак 320 ккал",
      notes: "белок 24 г",
      status: "active" as const,
      updated_at: new Date().toISOString(),
    };
    await replaceContourEntities("nutrition", [], [row], "create", row.id);
    const loaded = await listContourEntities("nutrition");
    expect(loaded).toHaveLength(1);
    const pending = await lifeOsDb.system_outbox_queue.count();
    expect(pending).toBe(1);
  });
});
