import type { Table } from "dexie";
import type { OpaqueCode, UUID } from "../../shared/types";
import { ActionJournal, type JournalActionEntry } from "./ActionJournal";

export interface PersistedJournalRow {
  readonly actionId: UUID;
  readonly sequence: number;
  readonly moduleCode: OpaqueCode;
  readonly aggregateId: UUID;
  readonly actionCode: OpaqueCode;
  readonly state: JournalActionEntry["state"];
  readonly reversible: boolean;
  readonly cursorIndex: number;
}

export interface JournalStorePort {
  putAll(rows: readonly PersistedJournalRow[]): Promise<void>;
  listAll(): Promise<readonly PersistedJournalRow[]>;
}

export class PersistentActionJournal {
  private readonly journal = new ActionJournal();
  private readonly store: JournalStorePort;

  public constructor(store: JournalStorePort) {
    this.store = store;
  }

  public async hydrate(): Promise<readonly JournalActionEntry[]> {
    const rows = await this.store.listAll();
    const sorted = [...rows].sort((a, b) => a.sequence - b.sequence);
    const internal = this.journal as unknown as {
      entries: JournalActionEntry[];
      cursor: number;
    };
    internal.entries.length = 0;
    let lastActiveIndex = -1;
    for (let i = 0; i < sorted.length; i += 1) {
      const row = sorted[i];
      if (!row) continue;
      const entry: JournalActionEntry = {
        actionId: row.actionId,
        sequence: row.sequence,
        moduleCode: row.moduleCode,
        aggregateId: row.aggregateId,
        actionCode: row.actionCode,
        state: row.state,
        reversible: row.reversible,
      };
      internal.entries.push(entry);
      if (row.state !== "undone") {
        lastActiveIndex = i;
      }
    }
    internal.cursor = lastActiveIndex;
    return this.journal.list();
  }

  public async recordApplied(params: {
    readonly moduleCode: OpaqueCode;
    readonly aggregateId: UUID;
    readonly actionCode: OpaqueCode;
    readonly reversible?: boolean;
  }): Promise<JournalActionEntry> {
    const entry = this.journal.recordApplied(params);
    await this.persist();
    return entry;
  }

  public async undo(): Promise<JournalActionEntry | undefined> {
    const entry = this.journal.undo();
    if (entry) await this.persist();
    return entry;
  }

  public async redo(): Promise<JournalActionEntry | undefined> {
    const entry = this.journal.redo();
    if (entry) await this.persist();
    return entry;
  }

  public list(): readonly JournalActionEntry[] {
    return this.journal.list();
  }

  private async persist(): Promise<void> {
    const list = this.journal.list();
    const rows: PersistedJournalRow[] = list.map((e, idx) => ({
      ...e,
      cursorIndex: idx,
    }));
    await this.store.putAll(rows);
  }
}

export function createDexieJournalStore(
  table: Table<PersistedJournalRow, string>,
): JournalStorePort {
  return {
    async putAll(rows) {
      await table.clear();
      if (rows.length > 0) {
        await table.bulkPut([...rows]);
      }
    },
    async listAll() {
      return table.toArray();
    },
  };
}
