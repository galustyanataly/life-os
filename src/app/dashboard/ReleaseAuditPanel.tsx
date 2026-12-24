import { useEffect, useState } from "react";
import { runReleaseAudit, type ReleaseAuditReport } from "../storage/release-audit";
import {
  buildReleaseReadinessReport,
  type ReleaseReadinessSummary,
} from "../storage/release-readiness";

export function ReleaseAuditPanel() {
  const [clientId, setClientId] = useState("");
  const [report, setReport] = useState<ReleaseAuditReport | null>(null);
  const [readiness, setReadiness] = useState<ReleaseReadinessSummary | null>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const refresh = async (idValue: string) => {
    const cleanId = idValue.trim() || undefined;
    const [next, nextReadiness] = await Promise.all([
      runReleaseAudit(cleanId),
      buildReleaseReadinessReport(cleanId),
    ]);
    setReport(next);
    setReadiness(nextReadiness);
    setCopied(false);
  };

  useEffect(() => {
    void refresh("");
  }, []);

  if (!report || !readiness) return null;

  const handleCopyReport = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(readiness.markdownReport);
        setCopied(true);
      }
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="surface-card vault-panel" aria-label="Чек-лист релиза и live-гейта">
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
          <strong>
            Релиз {readiness.version} · Контуров: {report.contoursCount} · БД: {report.dbName}
          </strong>
          <div className="muted">
            Таблиц Dexie: {report.dbTablesCount} · Smoke: {readiness.smokeAllOk ? "OK" : "CHECK"} ·
            Drive gate: {report.driveGate.state}
          </div>
        </div>
        <button className="button" type="button" onClick={() => setOpen((v) => !v)}>
          {open ? "Скрыть чек-лист" : "Чек-лист релиза"}
        </button>
      </div>
      {open && (
        <div style={{ marginTop: 10 }}>
          <div className="workspace-toolbar">
            <input
              className="input"
              style={{ flex: "1 1 260px" }}
              placeholder="Google OAuth Client ID (опционально для проверки live-гейта)"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            />
            <button className="button" type="button" onClick={() => void refresh(clientId)}>
              Проверить гейт
            </button>
            <button className="button" type="button" onClick={() => void handleCopyReport()}>
              {copied ? "Отчёт скопирован" : "Копировать отчёт"}
            </button>
          </div>
          <div className="entry-list">
            {report.items.map((item) => (
              <div className="entry-row" key={item.id}>
                <div>
                  <strong>{item.label}</strong>
                  <div className="muted">{item.detail}</div>
                </div>
                <span className={`badge ${item.status === "pass" ? "badge-done" : ""}`}>
                  {item.status === "pass" ? "OK" : "Ручная проверка"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
