import { useCallback, useEffect, useRef, useState } from "react";
import type { ActionJournalEntry } from "../storage/dexie-bridge";
import {
  buildEncryptedSnapshotBundle,
  restoreEncryptedSnapshotBundle,
} from "../storage/drive-snapshot";
import {
  compactAndMarkSynced,
  getOutboxSummary,
  retryFailedOutbox,
  type OutboxSummary,
} from "../storage/outbox-manager";
import { listRecentJournalEntries, restoreFromJournalEntry } from "../storage/journal-manager";
import {
  classifyDriveError,
  getDriveGateStatus,
  type DriveGateDiagnostics,
} from "../storage/drive-gate";

const EMPTY_SUMMARY: OutboxSummary = { pending: 0, failed: 0, synced: 0, dedupedEntities: 0 };

export function VaultOutboxPanel({
  contourSlug,
  onRestored,
  refreshSignal,
}: {
  contourSlug?: string;
  onRestored?: () => void;
  refreshSignal?: number;
}) {
  const [passphrase, setPassphrase] = useState("");
  const [summary, setSummary] = useState<OutboxSummary>(EMPTY_SUMMARY);
  const [journal, setJournal] = useState<ActionJournalEntry[]>([]);
  const [showJournal, setShowJournal] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [gate, setGate] = useState<DriveGateDiagnostics>(() =>
    getDriveGateStatus(
      { scope: "https://www.googleapis.com/auth/drive.file", pickerEnabled: false },
      typeof navigator === "undefined" ? true : navigator.onLine,
    ),
  );
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refreshOutbox = useCallback(async () => {
    try {
      const [next, recentJournal] = await Promise.all([
        getOutboxSummary(),
        listRecentJournalEntries(contourSlug, 8),
      ]);
      setSummary(next);
      setJournal(recentJournal);
    } catch {
      setSummary(EMPTY_SUMMARY);
      setJournal([]);
    }
    setGate(
      getDriveGateStatus(
        { scope: "https://www.googleapis.com/auth/drive.file", pickerEnabled: false },
        typeof navigator === "undefined" ? true : navigator.onLine,
      ),
    );
  }, [contourSlug]);

  useEffect(() => {
    void refreshOutbox();
  }, [refreshOutbox, refreshSignal]);

  const handleExportEncrypted = async () => {
    if (!passphrase.trim()) {
      setStatusMsg("Введите ключ шифрования (PBKDF2 + AES-256-GCM)");
      return;
    }
    setBusy(true);
    try {
      const bundle = await buildEncryptedSnapshotBundle(passphrase.trim());
      const blob = new Blob([bundle], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `life-os-vault-${new Date().toISOString().slice(0, 10)}.enc.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("Зашифрованный снапшот сохранён");
    } catch {
      setStatusMsg("Ошибка формирования снапшота");
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!passphrase.trim()) {
      setStatusMsg("Введите ключ шифрования перед восстановлением");
      e.target.value = "";
      return;
    }
    setBusy(true);
    try {
      const count = await restoreEncryptedSnapshotBundle(await file.text(), passphrase.trim());
      setStatusMsg(`Восстановлено сущностей (SHA-256 ОК): ${count}`);
      onRestored?.();
    } catch {
      setStatusMsg("Ошибка расшифровки или несовпадение SHA-256");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleCompactAndSync = async () => {
    setBusy(true);
    try {
      const count = await compactAndMarkSynced();
      await refreshOutbox();
      setStatusMsg(`Дедуплицировано и отмечено synced: ${count}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRetryFailed = async () => {
    setBusy(true);
    try {
      const count = await retryFailedOutbox();
      await refreshOutbox();
      setStatusMsg(`Возвращено в очередь: ${count}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreJournal = async (entry: ActionJournalEntry) => {
    setBusy(true);
    try {
      const count = await restoreFromJournalEntry(entry);
      await refreshOutbox();
      onRestored?.();
      setStatusMsg(`Откат по журналу #${entry.id ?? "?"}: записей ${count}`);
    } catch {
      setStatusMsg("Ошибка отката по журналу");
    } finally {
      setBusy(false);
    }
  };

  const handleProbeGate = (code: 403 | 429 | "timeout") => {
    const diag = classifyDriveError(code);
    setGate(diag);
    setStatusMsg(diag.message);
  };

  return (
    <section className="surface-card vault-panel" aria-label="Снапшоты и очередь Outbox">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 10,
          alignItems: "center",
        }}
      >
        <div>
          <strong>Хранилище и Outbox</strong>
          <div className="muted">
            Очередь: {summary.pending} pending · {summary.failed} failed · {summary.synced} synced ·
            сущностей: {summary.dedupedEntities}
          </div>
          <div className="muted" style={{ marginTop: 2 }}>
            Drive gate [{gate.state}]: {gate.message}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="button"
            type="button"
            onClick={() => void refreshOutbox()}
            disabled={busy}
          >
            Обновить
          </button>
          <button
            className="button"
            type="button"
            onClick={handleRetryFailed}
            disabled={busy || summary.failed === 0}
          >
            Ретрай failed
          </button>
          <button
            className="button"
            type="button"
            onClick={handleCompactAndSync}
            disabled={busy || (summary.pending === 0 && summary.failed === 0)}
          >
            Сжать и synced
          </button>
          <button
            className="button"
            type="button"
            onClick={() => setShowJournal((v) => !v)}
            disabled={busy}
          >
            Журнал ({journal.length})
          </button>
          <button
            className="button"
            type="button"
            onClick={() => handleProbeGate(403)}
            disabled={busy}
          >
            Тест 403
          </button>
          <button
            className="button"
            type="button"
            onClick={() => handleProbeGate(429)}
            disabled={busy}
          >
            Тест 429
          </button>
          <button
            className="button"
            type="button"
            onClick={() => handleProbeGate("timeout")}
            disabled={busy}
          >
            Тест timeout
          </button>
        </div>
      </div>
      <div className="vault-grid">
        <input
          className="input"
          type="password"
          placeholder="Пароль / ключ снапшота"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
        />
        <button
          className="button button-primary"
          type="button"
          onClick={handleExportEncrypted}
          disabled={busy}
        >
          Экспорт .enc.json
        </button>
        <button
          className="button"
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        >
          Восстановить .enc.json
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.enc.json,application/json"
          style={{ display: "none" }}
          onChange={handleRestoreFile}
        />
      </div>
      {showJournal && (
        <div
          className="domain-panel"
          style={{ marginTop: 12, marginBottom: 0 }}
          aria-label="Журнал действий"
        >
          <strong>Последние действия ({journal.length})</strong>
          {journal.length === 0 ? (
            <div className="muted" style={{ marginTop: 6 }}>
              Журнал пока пуст.
            </div>
          ) : (
            <div className="entry-list" style={{ marginTop: 8 }}>
              {journal.map((item) => (
                <div className="entry-row" key={item.id ?? `${item.entity_id}-${item.created_at}`}>
                  <div>
                    <strong>{item.action}</strong> ·{" "}
                    <span className="muted">{item.contour_slug}</span>
                    <div className="muted">{item.created_at.slice(0, 19).replace("T", " ")}</div>
                  </div>
                  <button
                    className="button"
                    type="button"
                    onClick={() => void handleRestoreJournal(item)}
                    disabled={busy}
                  >
                    Откатить до
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {statusMsg && (
        <div className="muted" style={{ marginTop: 8 }}>
          {statusMsg}
        </div>
      )}
    </section>
  );
}
