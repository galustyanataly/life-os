import { describe, expect, it } from "vitest";
import { classifyDriveError, getDriveGateStatus } from "../../src/app/storage/drive-gate";

describe("Stage 20 Drive Gate", () => {
  it("reports unconfigured when clientId is missing", () => {
    const status = getDriveGateStatus(
      { scope: "https://www.googleapis.com/auth/drive.file", pickerEnabled: false },
      true,
    );
    expect(status.state).toBe("unconfigured");
  });
  it("classifies 429 and 403 errors", () => {
    expect(classifyDriveError(429).retryAfterSec).toBe(60);
    expect(classifyDriveError(403).state).toBe("forbidden");
  });
});
