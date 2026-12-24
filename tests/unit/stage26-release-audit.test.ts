import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { isIosSafariStandalone, runReleaseAudit } from "../../src/app/storage/release-audit";

describe("Stage 26 Release Audit", () => {
  it("verifies 28 contours and Dexie v4 bridge tables", async () => {
    const report = await runReleaseAudit();
    expect(report.contoursCount).toBe(28);
    expect(report.dbTablesCount).toBeGreaterThanOrEqual(3);
    expect(report.items.find((i) => i.id === "dexie-v4-tables")?.status).toBe("pass");
    expect(report.driveGate.state).toBe("unconfigured");
    expect(isIosSafariStandalone()).toBe(false);
  });

  it("marks drive gate ready when clientId is provided", async () => {
    const report = await runReleaseAudit("test-client-id.apps.googleusercontent.com");
    expect(report.driveGate.state).toBe("ready");
  });
});
