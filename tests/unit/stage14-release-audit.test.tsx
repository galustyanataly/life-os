import { describe, expect, it } from "vitest";
import { CONTOUR_COUNT, contourRegistry } from "../../src/app/contour-registry";
import { LifeOSDatabase } from "../../src/platform/database";

describe("Stage 14 Release Audit Baseline", () => {
  it("preserves all 28 contours and Dexie v4 tables", () => {
    expect(contourRegistry).toHaveLength(CONTOUR_COUNT);
    const db = new LifeOSDatabase(`life_os_stage14_test_${Date.now()}`);
    expect(db.tables.map((t) => t.name)).toContain("system_entity_undo_snapshots");
    expect(db.tables.map((t) => t.name)).toContain("system_snapshot_history");
    expect(db.tables.map((t) => t.name)).toContain("system_outbox_queue");
    db.close();
  });
});
