import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  archiveDoneEntities,
  exportAllEntitiesJson,
  importAllEntitiesJson,
} from "../storage/db-maintenance";
import { getOutboxSummary, type OutboxSummary } from "../storage/outbox-manager";
import { getTodayDigest, type TodayDigest } from "../storage/today-digest";

const EMPTY_DIGEST: TodayDigest = {
  totalEntities: 0,
  activeCount: 0,
  doneCount: 0,
  todayKcal: 0,
  recentActive: [],
};

const EMPTY_OUTBOX: OutboxSummary = { pending: 0, failed: 0, synced: 0, dedupedEntities: 0 };

export function SystemStatusBar({
  refreshSignal,
  onChanged,
}: {
  refreshSignal?: number;
  onChanged?: () => void;
}) {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [digest, setDigest] = useState<TodayDigest>(EMPTY_DIGEST);
  const [outbox, setOutbox] = useState<OutboxSummary>(EMPTY_OUTBOX);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getTodayDigest(5), getOutboxSummary()])
      .then(([d, o]) => {
        if (!active) return;
        setDigest(d);
        setOutbox(o);
      })
      .catch(() => {
        if (!active) return;
        setDigest(EMPTY_DIGEST);
        setOutbox(EMPTY_OUTBOX);
      });
    return () => {
      active = false;
    };
  }, [refreshSignal]);

  const handleExportDb = async () => {
    setBusy(true);
    try {
      const json = await exportAllEntitiesJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `life-os-full-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Полный бэкап JSON сохранён");
    } catch {
      setNotice("Ошибка экспорта БД");
    } finally {
      setBusy(false);
    }
  };

  const handleImportDb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const count = await importAllEntitiesJson(await file.text());
      setNotice(`Импортировано записей в БД: ${count}`);
      onChanged?.();
    } catch {
      setNotice("Ошибка импорта БД");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleArchiveDone = async () => {
    setBusy(true);
    try {
      const count = await archiveDoneEntities();
      setNotice(`Архивировано выполненных: ${count}`);
      onChanged?.();
    } catch {
      setNotice("Ошибка архивации");
    } finally {
      setBusy(false);
    }
  };

  const swSupported = typeof navigator !== "undefined" && "serviceWorker" in navigator;

  return (
    <section className="surface-card vault-panel" aria-label="Сводка системы">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div>
          <strong>Life OS · {online ? "Онлайн" : "Офлайн"}</strong>
          <div className="muted">
            Записей: {digest.totalEntities} (в работе: {digest.activeCount} · готово:{" "}
            {digest.doneCount}) · Outbox: {outbox.pending} · PWA:{" "}
            {swSupported ? "SW готов" : "без SW"}
            {digest.todayKcal > 0 ? ` · сегодня: ${digest.todayKcal} ккал` : ""}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="button"
            type="button"
            onClick={() => void handleExportDb()}
            disabled={busy}
          >
            Экспорт всей БД
          </button>
          <button
            className="button"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
          >
            Импорт БД
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: "none" }}
            onChange={(e) => void handleImportDb(e)}
          />
          {digest.doneCount > 0 && (
            <button
              className="button"
              type="button"
              onClick={() => void handleArchiveDone()}
              disabled={busy}
            >
              Архивировать готовые ({digest.doneCount})
            </button>
          )}
          {digest.recentActive.length > 0 && (
            <button className="button" type="button" onClick={() => setExpanded((v) => !v)}>
              {expanded ? "Скрыть активные" : `В работе (${digest.recentActive.length})`}
            </button>
          )}
        </div>
      </div>
      {notice && (
        <div className="muted" style={{ marginTop: 6 }}>
          {notice}
        </div>
      )}
      {expanded && digest.recentActive.length > 0 && (
        <div className="entry-list" style={{ marginTop: 10 }}>
          {digest.recentActive.map((item) => (
            <Link
              key={item.id}
              to={`/${item.contour_slug}`}
              className="entry-row"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <div>
                <strong>{item.title}</strong>
                {item.notes && <div className="muted">{item.notes}</div>}
              </div>
              <span className="badge">{item.contour_slug}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
