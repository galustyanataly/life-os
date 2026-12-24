import { useState } from "react";
import { contourRegistry } from "../contour-registry";
import {
  listContourEntities,
  replaceContourEntities,
  type EntryStatus,
  type SliceEntityRecord,
} from "../storage/dexie-bridge";

export function QuickCaptureBar({ onCaptured }: { onCaptured: () => void }) {
  const [slug, setSlug] = useState(contourRegistry[0]?.slug ?? "time-actions");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<EntryStatus>("active");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  const handleCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || busy) return;
    setBusy(true);
    setFeedback("");
    try {
      const existing = await listContourEntities(slug);
      const now = new Date().toISOString();
      const id = `${slug}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry: SliceEntityRecord = {
        id,
        slice_id: slug,
        contour_slug: slug,
        title: cleanTitle,
        notes: "",
        status,
        updated_at: now,
      };
      await replaceContourEntities(slug, existing, [entry, ...existing], "create", id);
      setTitle("");
      setStatus("active");
      setFeedback(`Сохранено в ${slug}`);
      onCaptured();
    } catch {
      setFeedback("Ошибка сохранения в Dexie v4");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="surface-card vault-panel"
      onSubmit={(e) => void handleCapture(e)}
      aria-label="Быстрый ввод"
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <select
          className="select"
          aria-label="Контур для быстрого ввода"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          disabled={busy}
        >
          {contourRegistry.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.id} · {c.name}
            </option>
          ))}
        </select>
        <input
          className="input"
          style={{ flex: "1 1 220px" }}
          placeholder="Быстрая запись в любой контур…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
        />
        <select
          className="select"
          aria-label="Статус быстрой записи"
          value={status}
          onChange={(e) => setStatus(e.target.value as EntryStatus)}
          disabled={busy}
        >
          <option value="active">В работе</option>
          <option value="paused">Пауза</option>
          <option value="done">Готово</option>
        </select>
        <button className="button button-primary" type="submit" disabled={busy || !title.trim()}>
          Записать
        </button>
      </div>
      {feedback && (
        <div className="muted" style={{ marginTop: 6 }}>
          {feedback}
        </div>
      )}
    </form>
  );
}
