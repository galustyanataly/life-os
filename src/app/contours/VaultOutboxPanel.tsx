import { useEffect, useRef, useState } from "react";
import {
  buildEncryptedSnapshotBundle,
  listPendingOutbox,
  restoreEncryptedSnapshotBundle,
} from "../storage/drive-snapshot";
import { lifeOsDb } from "../storage/dexie-bridge";

export function VaultOutboxPanel({ onRestored }: { onRestored?: () => void }) {
  const [passphrase, setPassphrase] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refreshOutbox = async () => {
    try {
      const pending = await listPendingOutbox();
      setPendingCount(pending.length);
    } catch {
      setPendingCount(0);
    }
  };

  useEffect(() => {
    void refreshOutbox();
  }, []);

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

  const handleMarkSynced = async () => {
    setBusy(true);
    try {
      const pending = await listPendingOutbox();
      await lifeOsDb.transaction("rw", lifeOsDb.system_outbox_queue, async () => {
        for (const item of pending) {
          if (typeof item.id === "number") {
            await lifeOsDb.system_outbox_queue.update(item.id, { status: "synced" });
          }
        }
      });
      await refreshOutbox();
      setStatusMsg(`Отмечено синхронизированными: ${pending.length}`);
    } finally {
      setBusy(false);
    }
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
          <div className="muted">Очередь ожидания: {pendingCount} · AES-256-GCM + SHA-256</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="button" type="button" onClick={refreshOutbox} disabled={busy}>
            Обновить очередь
          </button>
          <button
            className="button"
            type="button"
            onClick={handleMarkSynced}
            disabled={busy || pendingCount === 0}
          >
            Отметить synced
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
      {statusMsg && (
        <div className="muted" style={{ marginTop: 8 }}>
          {statusMsg}
        </div>
      )}
    </section>
  );
}
