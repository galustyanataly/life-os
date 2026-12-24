import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { buildReleaseReadinessReport } from "../../src/app/storage/release-readiness";

describe("Stage 28 Release Readiness", () => {
  it("builds a complete readiness report and manual checklist", async () => {
    const summary = await buildReleaseReadinessReport();
    expect(summary.version).toBe("1.0.0-stage28");
    expect(summary.contoursCount).toBe(28);
    expect(summary.smokeAllOk).toBe(true);
    expect(summary.pendingManualChecks).toHaveLength(4);
    expect(summary.markdownReport).toContain("https://galustyanataly.github.io/life-os/");
  });
});
