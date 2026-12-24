import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ContourDefinition } from "../contour-registry";

export type EntryStatus = "active" | "paused" | "done";

export interface ContourEntry {
  id: string;
  contourSlug: string;
  title: string;
  notes: string;
  status: EntryStatus;
  updatedAt: string;
}

interface HistoryState {
  past: ContourEntry[][];
  present: ContourEntry[];
  future: ContourEntry[][];
}

function storageKey(slug: string): string {
  return `lifeos.stage16.entries.${slug}`;
}

function loadEntries(slug: string): ContourEntry[] {
  try {
    const raw = localStorage.getItem(storageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ContourEntry[]) : [];
  } catch {
    return [];
  }
}

function saveEntries(slug: string, entries: ContourEntry[]): void {
  try {
    localStorage.setItem(storageKey(slug), JSON.stringify(entries));
  } catch {
    // ignore quota errors in restricted mode
  }
}

export function ContourWorkspace({ contour }: { contour: ContourDefinition }) {
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: loadEntries(contour.slug),
    future: [],
  }));
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<EntryStatus>("active");
  const [filterStatus, setFilterStatus] = useState<"all" | EntryStatus>("all");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    setHistory({ past: [], present: loadEntries(contour.slug), future: [] });
    setEditingId(null);
    setTitle("");
    setNotes("");
    setStatus("active");
    setFilterStatus("all");
    setQuery("");
  }, [contour.slug]);

  const commit = (nextEntries: ContourEntry[]) => {
    saveEntries(contour.slug, nextEntries);
    setHistory((prev) => ({
      past: [...prev.past.slice(-29), prev.present],
      present: nextEntries,
      future: [],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const now = new Date().toISOString();
    if (editingId) {
      const next = history.present.map((item) =>
        item.id === editingId
          ? { ...item, title: cleanTitle, notes: notes.trim(), status, updatedAt: now }
          : item,
      );
      commit(next);
      setEditingId(null);
    } else {
      const entry: ContourEntry = {
        id: `${contour.slug}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        contourSlug: contour.slug,
        title: cleanTitle,
        notes: notes.trim(),
        status,
        updatedAt: now,
      };
      commit([entry, ...history.present]);
    }
    setTitle("");
    setNotes("");
    setStatus("active");
  };

  const handleEdit = (entry: ContourEntry) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setNotes(entry.notes);
    setStatus(entry.status);
  };

  const handleToggleDone = (entry: ContourEntry) => {
    const nextStatus: EntryStatus = entry.status === "done" ? "active" : "done";
    commit(
      history.present.map((item) =>
        item.id === entry.id
          ? { ...item, status: nextStatus, updatedAt: new Date().toISOString() }
          : item,
      ),
    );
  };

  const handleDelete = (id: string) => {
    commit(history.present.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handleUndo = () => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      saveEntries(contour.slug, previous);
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  };

  const handleRedo = () => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      saveEntries(contour.slug, next);
      return { past: [...prev.past, prev.present], present: next, future: prev.future.slice(1) };
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(history.present, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `life-os-${contour.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.present.filter((item) => {
      if (filterStatus !== "all" && item.status !== filterStatus) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || item.notes.toLowerCase().includes(q);
    });
  }, [history.present, filterStatus, query]);

  return (
    <section className="surface-card" aria-label={contour.name}>
      <div className="workspace-header">
        <div>
          <div className="muted">
            Контур {contour.id} · {contour.group}
          </div>
          <h2 style={{ margin: "2px 0 0" }}>
            {contour.icon} {contour.name}
          </h2>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            className="button"
            type="button"
            onClick={handleUndo}
            disabled={history.past.length === 0}
          >
            Undo
          </button>
          <button
            className="button"
            type="button"
            onClick={handleRedo}
            disabled={history.future.length === 0}
          >
            Redo
          </button>
          <button className="button" type="button" onClick={handleExportJson}>
            Экспорт JSON
          </button>
          <Link
            className="button"
            to="/"
            style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
          >
            На главную
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 10, marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ flex: "1 1 260px" }}
            placeholder="Название записи"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select
            className="select"
            value={status}
            onChange={(e) => setStatus(e.target.value as EntryStatus)}
            aria-label="Статус"
          >
            <option value="active">В работе</option>
            <option value="paused">Пауза</option>
            <option value="done">Готово</option>
          </select>
          <button className="button button-primary" type="submit">
            {editingId ? "Сохранить" : "Добавить"}
          </button>
          {editingId && (
            <button
              className="button"
              type="button"
              onClick={() => {
                setEditingId(null);
                setTitle("");
                setNotes("");
                setStatus("active");
              }}
            >
              Отмена
            </button>
          )}
        </div>
        <textarea
          className="textarea"
          placeholder="Заметки, параметры, ссылки"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>

      <div className="workspace-toolbar">
        <input
          className="input"
          style={{ flex: "1 1 220px" }}
          placeholder="Поиск по записям"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="select"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as "all" | EntryStatus)}
          aria-label="Фильтр статуса"
        >
          <option value="all">Все ({history.present.length})</option>
          <option value="active">В работе</option>
          <option value="paused">Пауза</option>
          <option value="done">Готово</option>
        </select>
      </div>

      <div className="entry-list">
        {visible.length === 0 ? (
          <div className="muted">Записей пока нет. Добавьте первую запись выше.</div>
        ) : (
          visible.map((entry) => (
            <div className="entry-row" key={entry.id}>
              <div style={{ flex: "1 1 260px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong>{entry.title}</strong>
                  <span className={`badge ${entry.status === "done" ? "badge-done" : ""}`}>
                    {entry.status === "done"
                      ? "Готово"
                      : entry.status === "paused"
                        ? "Пауза"
                        : "В работе"}
                  </span>
                </div>
                {entry.notes && (
                  <div className="muted" style={{ marginTop: 4 }}>
                    {entry.notes}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button className="button" type="button" onClick={() => handleToggleDone(entry)}>
                  {entry.status === "done" ? "Вернуть" : "Готово"}
                </button>
                <button className="button" type="button" onClick={() => handleEdit(entry)}>
                  Изменить
                </button>
                <button className="button" type="button" onClick={() => handleDelete(entry.id)}>
                  Удалить
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
