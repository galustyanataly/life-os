import { useEffect, useState } from "react";
import { createHabitRecord, createJournalEntryRecord } from "../../modules/habits-journal/slicesBC";
import { buildTaskOutboxEnvelope, createTaskRecord } from "../../modules/time-actions/sliceA";
import type { LifeOSDatabase, SliceEntityRow } from "../../platform/database";
import { createDexieJournalStore, PersistentActionJournal } from "../../platform/journal";
import { asOpaqueCode, asUUID, createUUID } from "../../shared/types";
import { JournalControlsPanel } from "./JournalControlsPanel";

export function SliceCrudPanel({
  db,
  slug,
}: {
  readonly db: LifeOSDatabase;
  readonly slug: string;
}) {
  const moduleCode = slug === "time-actions" ? "act" : slug === "habits-routines" ? "hab" : "jrn";
  const [title, setTitle] = useState("");
  const [items, setItems] = useState<readonly SliceEntityRow[]>([]);
  const [journalRevision, setJournalRevision] = useState(0);
  const [pendingOutboxCount, setPendingOutboxCount] = useState(0);
  const [snapshotCount, setSnapshotCount] = useState(0);

  async function refresh() {
    const rows = await db.slice_entities.where("moduleCode").equals(moduleCode).toArray();
    setItems(rows);
    const pending = await db.system_outbox_queue.where("status").equals("pending").count();
    setPendingOutboxCount(pending);
    const snaps = await db.system_snapshot_history.count();
    setSnapshotCount(snaps);
  }

  useEffect(() => {
    void refresh();
  }, [moduleCode]);

  async function handleAdd() {
    const trimmed = title.trim();
    if (!trimmed) return;
    const nowIso = new Date().toISOString();
    let row: SliceEntityRow;
    let actionCode = "task_create";
    let eventCode = "evt_task_created";
    if (moduleCode === "act") {
      const task = createTaskRecord(trimmed, nowIso);
      const envelope = buildTaskOutboxEnvelope(task, `outbox-${task.id}-${createUUID()}`);
      row = { id: task.id, moduleCode: "act", title: task.title, updatedAt: task.updatedAt };
      actionCode = "task_create";
      eventCode = envelope.eventCode;
      await db.system_outbox_queue.put({
        idempotencyKey: envelope.idempotencyKey,
        moduleCode: "act",
        aggregateId: task.id,
        eventCode,
        queuedAt: nowIso,
        status: "pending",
      });
    } else if (moduleCode === "hab") {
      const habit = createHabitRecord(trimmed, "daily", nowIso);
      row = { id: habit.id, moduleCode: "hab", title: habit.name, updatedAt: habit.updatedAt };
      actionCode = "habit_create";
      eventCode = "evt_habit_created";
      await db.system_outbox_queue.put({
        idempotencyKey: `outbox-${habit.id}-${createUUID()}`,
        moduleCode: "hab",
        aggregateId: habit.id,
        eventCode,
        queuedAt: nowIso,
        status: "pending",
      });
    } else {
      const entry = createJournalEntryRecord(trimmed, nowIso);
      row = { id: entry.id, moduleCode: "jrn", title: entry.body, updatedAt: entry.updatedAt };
      actionCode = "journal_create";
      eventCode = "evt_journal_created";
      await db.system_outbox_queue.put({
        idempotencyKey: `outbox-${entry.id}-${createUUID()}`,
        moduleCode: "jrn",
        aggregateId: entry.id,
        eventCode,
        queuedAt: nowIso,
        status: "pending",
      });
    }
    await db.slice_entities.put(row);
    const journal = new PersistentActionJournal(createDexieJournalStore(db.system_action_journal));
    await journal.hydrate();
    const entry = await journal.recordApplied({
      moduleCode: asOpaqueCode(moduleCode),
      aggregateId: asUUID(row.id),
      actionCode: asOpaqueCode(actionCode),
    });
    await db.system_entity_undo_snapshots.put({
      actionId: String(entry.actionId),
      aggregateId: row.id,
      moduleCode,
      previousRow: null,
      nextRow: row,
    });
    setTitle("");
    setJournalRevision((r) => r + 1);
    await refresh();
  }

  async function handleDelete(id: string) {
    const existing = (await db.slice_entities.get(id)) ?? null;
    await db.slice_entities.delete(id);
    const journal = new PersistentActionJournal(createDexieJournalStore(db.system_action_journal));
    await journal.hydrate();
    const entry = await journal.recordApplied({
      moduleCode: asOpaqueCode(moduleCode),
      aggregateId: asUUID(id),
      actionCode: asOpaqueCode("entity_delete"),
    });
    await db.system_entity_undo_snapshots.put({
      actionId: String(entry.actionId),
      aggregateId: id,
      moduleCode,
      previousRow: existing,
      nextRow: null,
    });
    setJournalRevision((r) => r + 1);
    await refresh();
  }

  return (
    <div style={{ marginTop: 16 }}>
      <p className="muted">
        Очередь Outbox (pending): {pendingOutboxCount} · Снапшотов: {snapshotCount}
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          aria-label="Новая запись"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Новая запись…"
          className="button"
          style={{ background: "var(--color-surface)", flex: "1 1 200px" }}
        />
        <button type="button" className="button" onClick={() => void handleAdd()}>
          Сохранить
        </button>
      </div>
      <ul style={{ marginTop: 12, paddingLeft: 20 }}>
        {items.map((item) => (
          <li key={item.id} style={{ marginBottom: 6 }}>
            <span>{item.title}</span>{" "}
            <button type="button" className="button" onClick={() => void handleDelete(item.id)}>
              Удалить
            </button>
          </li>
        ))}
      </ul>
      <JournalControlsPanel
        db={db}
        revision={journalRevision}
        onJournalChange={() => void refresh()}
      />
    </div>
  );
}
