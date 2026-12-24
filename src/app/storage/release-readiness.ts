import { contourRegistry } from "../contour-registry";
import { lifeOsDb } from "./dexie-bridge";
import { isIosSafariStandalone, runReleaseAudit } from "./release-audit";
import { runPwaSmokeCheck } from "./pwa-smoke";

export interface ReleaseReadinessSummary {
  version: string;
  generatedAt: string;
  repoSlug: string;
  pagesUrl: string;
  contoursCount: number;
  dbName: string;
  dbTablesCount: number;
  iosSafariStandalone: boolean;
  smokeAllOk: boolean;
  driveGateState: string;
  pendingManualChecks: string[];
  markdownReport: string;
}

export async function buildReleaseReadinessReport(
  clientId?: string,
): Promise<ReleaseReadinessSummary> {
  const [audit, smoke] = await Promise.all([
    runReleaseAudit(clientId),
    Promise.resolve(runPwaSmokeCheck()),
  ]);
  const repoSlug = "galustyanataly/life-os";
  const pagesUrl = "https://galustyanataly.github.io/life-os/";
  const generatedAt = new Date().toISOString();
  const pendingManualChecks = [
    "Проверить зелёный workflow Deploy Life OS PWA в GitHub Actions",
    "Открыть https://galustyanataly.github.io/life-os/ и проверить рендер всех 28 контуров",
    "Прогнать live-гейт Google Drive (drive.file + Picker) с реальным OAuth Client ID",
    "Проверить PWA в Safari на iPhone (Add to Home Screen, standalone, офлайн и Dexie v4)",
  ];

  const markdownReport = [
    "# Life OS Release Readiness (Stage 28)",
    "",
    `- Version: ${audit.version}`,
    `- Generated: ${generatedAt}`,
    `- Repository: ${repoSlug}`,
    `- Pages URL: ${pagesUrl}`,
    `- Contours: ${contourRegistry.length}`,
    `- Dexie DB: ${lifeOsDb.name} (${audit.dbTablesCount} tables)`,
    `- PWA Smoke: ${smoke.allOk ? "PASS" : "CHECK"}`,
    `- Drive Gate: ${audit.driveGate.state}`,
    `- iOS Safari Standalone: ${isIosSafariStandalone() ? "YES" : "MANUAL_REQUIRED"}`,
    "",
    "## Manual Live Gate Checklist",
    ...pendingManualChecks.map((item) => `- [ ] ${item}`),
  ].join("\n");

  return {
    version: "1.0.0-stage28",
    generatedAt,
    repoSlug,
    pagesUrl,
    contoursCount: contourRegistry.length,
    dbName: lifeOsDb.name,
    dbTablesCount: audit.dbTablesCount,
    iosSafariStandalone: audit.iosSafariStandalone,
    smokeAllOk: smoke.allOk,
    driveGateState: audit.driveGate.state,
    pendingManualChecks,
    markdownReport,
  };
}
