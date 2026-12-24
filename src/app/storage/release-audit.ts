import { contourRegistry } from "../contour-registry";
import { lifeOsDb } from "./dexie-bridge";
import { getDriveGateStatus, type DriveGateDiagnostics } from "./drive-gate";

export interface ReleaseChecklistItem {
  id: string;
  label: string;
  status: "pass" | "manual_required";
  detail: string;
}

export interface ReleaseAuditReport {
  version: string;
  contoursCount: number;
  dbName: string;
  dbTablesCount: number;
  iosSafariStandalone: boolean;
  driveGate: DriveGateDiagnostics;
  items: ReleaseChecklistItem[];
}

export function isIosSafariStandalone(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const nav = navigator as Navigator & { standalone?: boolean };
  return isIos && Boolean(nav.standalone);
}

export async function runReleaseAudit(clientId?: string): Promise<ReleaseAuditReport> {
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  const driveGate = getDriveGateStatus(
    {
      ...(clientId ? { clientId } : {}),
      scope: "https://www.googleapis.com/auth/drive.file",
      pickerEnabled: Boolean(clientId),
    },
    online,
  );
  const tables = lifeOsDb.tables.map((t) => t.name);
  const requiredTables = ["slice_entities", "system_action_journal", "system_outbox_queue"];
  const hasAllTables = requiredTables.every((name) => tables.includes(name));
  const standalone = isIosSafariStandalone();

  const items: ReleaseChecklistItem[] = [
    {
      id: "contours-28",
      label: "Реестр всех 28 контуров",
      status: contourRegistry.length === 28 ? "pass" : "manual_required",
      detail: `Найдено контуров: ${contourRegistry.length}`,
    },
    {
      id: "dexie-v4-tables",
      label: "Схема Dexie v4 (3 таблицы моста: сущности, журнал, outbox)",
      status: hasAllTables ? "pass" : "manual_required",
      detail: `Таблиц: ${tables.length}`,
    },
    {
      id: "drive-live-gate",
      label: "Live-гейт Google Drive (drive.file + Picker)",
      status: "manual_required",
      detail: driveGate.message,
    },
    {
      id: "ios-safari-pwa",
      label: "Проверка PWA в Safari на iPhone (Add to Home Screen)",
      status: standalone ? "pass" : "manual_required",
      detail: standalone ? "Запущено в standalone" : "Требуется ручная проверка на iPhone",
    },
  ];

  return {
    version: "1.0.0-stage26",
    contoursCount: contourRegistry.length,
    dbName: lifeOsDb.name,
    dbTablesCount: tables.length,
    iosSafariStandalone: standalone,
    driveGate,
    items,
  };
}
