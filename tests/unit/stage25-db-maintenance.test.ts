import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { lifeOsDb, replaceContourEntities } from "../../src/app/storage/dexie-bridge";
import {
  archiveDoneEntities,
  exportAllEntitiesJson,
  importAllEntitiesJson,
} from "../../src/app/storage/db-maintenance";
import { getTodayDigest } from "../../src/app/storage/today-digest";

describe("Stage 25 DB Maintenance", () => {
  it("exports, imports and archives done entities", async () => {
    await lifeOsDb.delete();
    await lifeOsDb.open();
    const now = new Date().toISOString();
    await replaceContourEntities(
      "shopping",
      [],
      [
        {
          id: "s-1",
          slice_id: "shopping",
          contour_slug: "shopping",
          title: "Лак матовый",
          notes: "",
          status: "done",
          updated_at: now,
        },
        {
          id: "s-2",
          slice_id: "shopping",
          contour_slug: "shopping",
          title: "Плинтус",
          notes: "",
          status: "active",
          updated_at: now,
        },
      ],
      "create",
      "s-1",
    );
    const exported = await exportAllEntitiesJson();
    const archived = await archiveDoneEntities();
    expect(archived).toBe(1);
    const digestAfterArchive = await getTodayDigest();
    expect(digestAfterArchive.totalEntities).toBe(1);
    expect(digestAfterArchive.doneCount).toBe(0);

    await lifeOsDb.delete();
    await lifeOsDb.open();
    const imported = await importAllEntitiesJson(exported);
    expect(imported).toBe(2);
    const digestAfterImport = await getTodayDigest();
    expect(digestAfterImport.totalEntities).toBe(2);
  });
});
