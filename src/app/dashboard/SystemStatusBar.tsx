import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

export function SystemStatusBar({ refreshSignal }: { refreshSignal?: number }) {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [digest, setDigest] = useState<TodayDigest>(EMPTY_DIGEST);
  const [outbox, setOutbox] = useState<OutboxSummary>(EMPTY_OUTBOX);
  const [expanded, setExpanded] = useState(false);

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
        {digest.recentActive.length > 0 && (
          <button className="button" type="button" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Скрыть активные" : `В работе (${digest.recentActive.length})`}
          </button>
        )}
      </div>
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
