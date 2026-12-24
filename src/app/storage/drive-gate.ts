export type DriveGateState =
  "offline" | "unconfigured" | "ready" | "rate_limited" | "forbidden" | "timeout";

export interface DriveGateConfig {
  clientId?: string;
  scope: "https://www.googleapis.com/auth/drive.file";
  pickerEnabled: boolean;
}

export interface DriveGateDiagnostics {
  state: DriveGateState;
  message: string;
  retryAfterSec?: number;
}

export function classifyDriveError(
  statusOrCode: number | "timeout" | "offline",
): DriveGateDiagnostics {
  if (statusOrCode === "offline") {
    return {
      state: "offline",
      message: "Нет сети: операции остаются в локальном Outbox (Dexie v4).",
    };
  }
  if (statusOrCode === "timeout") {
    return {
      state: "timeout",
      message: "Таймаут запроса к Google Drive: повторите позже или используйте .enc.json.",
    };
  }
  if (statusOrCode === 403) {
    return {
      state: "forbidden",
      message: "Доступ запрещён (403): проверьте токен или права drive.file.",
    };
  }
  if (statusOrCode === 429) {
    return {
      state: "rate_limited",
      message: "Лимит запросов Google Drive (429): включите бэкофф и ретрай failed.",
      retryAfterSec: 60,
    };
  }
  return { state: "ready", message: "Канал готов к ручному live-гейту." };
}

export function getDriveGateStatus(config: DriveGateConfig, online: boolean): DriveGateDiagnostics {
  if (!online) {
    return classifyDriveError("offline");
  }
  if (!config.clientId || config.clientId.trim().length === 0) {
    return {
      state: "unconfigured",
      message:
        "OAuth Client ID не задан (0 ₽ режим): доступен локальный экспорт/восстановление .enc.json.",
    };
  }
  return {
    state: "ready",
    message: config.pickerEnabled
      ? "drive.file + Picker настроены для ручного live-гейта."
      : "drive.file задан; для выбора файла в браузере требуется Picker.",
  };
}
