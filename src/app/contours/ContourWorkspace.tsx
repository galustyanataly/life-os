import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { ContourDefinition } from "../contour-registry";
import {
  listContourEntities,
  replaceContourEntities,
  type EntryStatus,
  type SliceEntityRecord,
} from "../storage/dexie-bridge";
import { getContourPreset } from "./contour-presets";
import { DomainForms, type DomainDraft } from "./DomainForms";
import { VaultOutboxPanel } from "./VaultOutboxPanel";

interface HistoryState {
  past: SliceEntityRecord[][];
  present: SliceEntityRecord[];
  future: SliceEntityRecord[][];
}

export function ContourWorkspace({ contour }: { contour: ContourDefinition }) {
  const preset = getContourPreset(contour.slug);
  const [history, setHistory] = useState<HistoryState>({ past: [], present: [], future: [] });
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<EntryStatus>("active");
  const [filterStatus, setFilterStatus] = useState<"all" | EntryStatus>("all");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>("");
  const [reloadTick, setReloadTick] = useState(0);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const reload = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listContourEntities(contour.slug)
      .then((rows) => {
        if (!active) return;
        setHistory({ past: [], present: rows, future: [] });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contour.slug, reloadTick]);

  const applyMutation = async (
    nextRows: SliceEntityRecord[],
    action: "create" | "update" | "delete" | "restore",
    targetId: string,
  ) => {
    const prevRows = history.present;
    await replaceContourEntities(contour.slug, prevRows, nextRows, action, targetId);
    setHistory((prev) => ({
      past: [...prev.past.slice(-29), prev.present],
      present: nextRows,
      future: [],
    }));
    setNotice("Сохранено в Dexie v4 + Outbox");
  };

  const createEntry = async (
    cleanTitle: string,
    cleanNotes: string,
    meta?: Record<string, string | number | boolean>,
  ) => {
    const now = new Date().toISOString();
    const id = `${contour.slug}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const entry: SliceEntityRecord = {
      id,
      slice_id: contour.slug,
      contour_slug: contour.slug,
      title: cleanTitle,
      notes: cleanNotes,
      status,
      ...(meta ? { meta } : {}),
      updated_at: now,
    };
    await applyMutation([entry, ...history.present], "create", id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const now = new Date().toISOString();
    if (editingId) {
      const next = history.present.map((item) =>
        item.id === editingId
          ? { ...item, title: cleanTitle, notes: notes.trim(), status, updated_at: now }
          : item,
      );
      await applyMutation(next, "update", editingId);
      setEditingId(null);
    } else {
      await createEntry(cleanTitle, notes.trim());
    }
    setTitle("");
    setNotes("");
    setStatus("active");
  };

  const handleDomainDraft = async (draft: DomainDraft) => {
    await createEntry(draft.title, draft.notes, draft.meta);
  };

  const handleEdit = (entry: SliceEntityRecord) => {
    setEditingId(entry.id);
    setTitle(entry.title);
    setNotes(entry.notes);
    setStatus(entry.status);
  };

  const handleToggleDone = async (entry: SliceEntityRecord) => {
    const nextStatus: EntryStatus = entry.status === "done" ? "active" : "done";
    const next = history.present.map((item) =>
      item.id === entry.id
        ? { ...item, status: nextStatus, updated_at: new Date().toISOString() }
        : item,
    );
    await applyMutation(next, "update", entry.id);
  };

  const handleDelete = async (id: string) => {
    const next = history.present.filter((item) => item.id !== id);
    await applyMutation(next, "delete", id);
    if (editingId === id) setEditingId(null);
  };

  const handleUndo = async () => {
    if (history.past.length === 0) return;
    const previous = history.past[history.past.length - 1];
    await replaceContourEntities(
      contour.slug,
      history.present,
      previous,
      "restore",
      previous[0]?.id ?? contour.slug,
    );
    setHistory((prev) => ({
      past: prev.past.slice(0, -1),
      present: previous,
      future: [prev.present, ...prev.future],
    }));
    setNotice("Откат выполнен (Undo)");
  };

  const handleRedo = async () => {
    if (history.future.length === 0) return;
    const next = history.future[0];
    await replaceContourEntities(
      contour.slug,
      history.present,
      next,
      "restore",
      next[0]?.id ?? contour.slug,
    );
    setHistory((prev) => ({
      past: [...prev.past, prev.present],
      present: next,
      future: prev.future.slice(1),
    }));
    setNotice("Повтор выполнен (Redo)");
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

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as unknown;
      if (!Array.isArray(raw)) return;
      const now = new Date().toISOString();
      const normalized: SliceEntityRecord[] = raw.map((item, idx) => {
        const obj = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        const statusVal: EntryStatus =
          obj.status === "done" || obj.status === "paused" ? obj.status : "active";
        return {
          id:
            typeof obj.id === "string" && obj.id
              ? obj.id
              : `${contour.slug}-imp-${Date.now()}-${idx}`,
          slice_id: contour.slug,
          contour_slug: contour.slug,
          title:
            typeof obj.title === "string" && obj.title.trim()
              ? obj.title.trim()
              : `Запись ${idx + 1}`,
          notes: typeof obj.notes === "string" ? obj.notes : "",
          status: statusVal,
          updated_at: typeof obj.updated_at === "string" ? obj.updated_at : now,
        };
      });
      await applyMutation(normalized, "restore", normalized[0]?.id ?? contour.slug);
      setNotice(`Импортировано записей: ${normalized.length}`);
    } catch {
      setNotice("Ошибка импорта JSON");
    } finally {
      e.target.value = "";
    }
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.present.filter((item) => {
      if (filterStatus !== "all" && item.status !== filterStatus) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || item.notes.toLowerCase().includes(q);
    });
  }, [history.present, filterStatus, query]);

  const kcalSum = useMemo(() => {
    if (contour.slug !== "nutrition") return null;
    return history.present.reduce((acc, item) => {
      const raw = item.meta?.kcal;
      return acc + (typeof raw === "number" ? raw : 0);
    }, 0);
  }, [contour.slug, history.present]);

  return (
    <div>
      <VaultOutboxPanel onRestored={reload} />
      <section className="surface-card" aria-label={contour.name}>
        <div className="workspace-header">
          <div>
            <div className="muted">
              Контур {contour.id} · {contour.group}
            </div>
            <h2 style={{ margin: "2px 0 0" }}>
              {contour.icon} {contour.name}
            </h2>
            {preset.dailyTargetHint && (
              <div className="muted" style={{ marginTop: 4 }}>
                {preset.dailyTargetHint}
              </div>
            )}
            {kcalSum !== null && (
              <div className="muted" style={{ marginTop: 4 }}>
                Итого по записям: {kcalSum} ккал (цель 1 200–1 300 ккал)
              </div>
            )}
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
            <button
              className="button"
              type="button"
              onClick={() => importInputRef.current?.click()}
            >
              Импорт JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={handleImportFile}
            />
            <Link
              className="button"
              to="/"
              style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
            >
              На главную
            </Link>
          </div>
        </div>

        <DomainForms slug={contour.slug} onCreateDraft={handleDomainDraft} />

        <div className="workspace-toolbar" aria-label="Быстрые шаблоны">
          {preset.quickTemplates.map((tpl) => (
            <button
              className="button"
              key={tpl.title}
              type="button"
              onClick={() => void createEntry(tpl.title, tpl.notes, tpl.meta)}
            >
              + {tpl.title}
            </button>
          ))}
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
          {notice && (
            <span className="muted" style={{ alignSelf: "center" }}>
              {notice}
            </span>
          )}
        </div>

        <div className="entry-list">
          {loading ? (
            <div className="muted">Загрузка из Dexie v4…</div>
          ) : visible.length === 0 ? (
            <div className="muted">Записей пока нет. Выберите шаблон выше или добавьте запись.</div>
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
                  <button
                    className="button"
                    type="button"
                    onClick={() => void handleToggleDone(entry)}
                  >
                    {entry.status === "done" ? "Вернуть" : "Готово"}
                  </button>
                  <button className="button" type="button" onClick={() => handleEdit(entry)}>
                    Изменить
                  </button>
                  <button
                    className="button"
                    type="button"
                    onClick={() => void handleDelete(entry.id)}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
