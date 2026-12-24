import { useEffect, useState } from "react";
import type { LifeOSDatabase } from "../../platform/database";
import {
  createDexieJournalStore,
  PersistentActionJournal,
  type JournalActionEntry,
} from "../../platform/journal";

export function JournalControlsPanel({
  db,
  revision = 0,
  onJournalChange,
}: {
  readonly db: LifeOSDatabase;
  readonly revision?: number;
  readonly onJournalChange?: () => void;
}) {
  const [entries, setEntries] = useState<readonly JournalActionEntry[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>("");

  async function loadJournal() {
    const journal = new PersistentActionJournal(createDexieJournalStore(db.system_action_journal));
    const rows = await journal.hydrate();
    setEntries(rows);
  }

  useEffect(() => {
    void loadJournal();
  }, [db, revision]);

  async function applySnapshotState(
    actionId: string,
    targetRow: {
      readonly id: string;
      readonly moduleCode: string;
      readonly title: string;
      readonly updatedAt: string;
    } | null,
  ) {
    const snap = await db.system_entity_undo_snapshots.get(actionId);
    if (!snap) return;
    if (targetRow) {
      await db.slice_entities.put(targetRow);
    } else {
      await db.slice_entities.delete(snap.aggregateId);
    }
  }

  async function handleUndo() {
    const journal = new PersistentActionJournal(createDexieJournalStore(db.system_action_journal));
    await journal.hydrate();
    const undone = await journal.undo();
    if (undone) {
      const snap = await db.system_entity_undo_snapshots.get(undone.actionId);
      if (snap) {
        await applySnapshotState(undone.actionId, snap.previousRow);
      }
    }
    setEntries(journal.list());
    setStatusMessage(undone ? `Undo: ${undone.actionCode}` : "Нет действий для Undo");
    onJournalChange?.();
  }

  async function handleRedo() {
    const journal = new PersistentActionJournal(createDexieJournalStore(db.system_action_journal));
    await journal.hydrate();
    const redone = await journal.redo();
    if (redone) {
      const snap = await db.system_entity_undo_snapshots.get(redone.actionId);
      if (snap) {
        await applySnapshotState(redone.actionId, snap.nextRow);
      }
    }
    setEntries(journal.list());
    setStatusMessage(redone ? `Redo: ${redone.actionCode}` : "Нет действий для Redo");
    onJournalChange?.();
  }

  return (
    <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="button" onClick={() => void handleUndo()}>
          Undo
        </button>
        <button type="button" className="button" onClick={() => void handleRedo()}>
          Redo
        </button>
        <span className="muted">Журнал: {entries.length}</span>
        {statusMessage ? <span className="muted">{statusMessage}</span> : null}
      </div>
    </div>
  );
}
