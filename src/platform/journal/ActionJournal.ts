import type { OpaqueCode, UUID } from "../../shared/types";
import { createUUID } from "../../shared/types";

export interface JournalActionEntry {
  readonly actionId: UUID;
  readonly sequence: number;
  readonly moduleCode: OpaqueCode;
  readonly aggregateId: UUID;
  readonly actionCode: OpaqueCode;
  readonly state: "applied" | "undone" | "redone";
  readonly reversible: boolean;
}

export class ActionJournal {
  private readonly entries: JournalActionEntry[] = [];
  private cursor = -1;

  public recordApplied(params: {
    readonly moduleCode: OpaqueCode;
    readonly aggregateId: UUID;
    readonly actionCode: OpaqueCode;
    readonly reversible?: boolean;
  }): JournalActionEntry {
    this.entries.splice(this.cursor + 1);
    const entry: JournalActionEntry = {
      actionId: createUUID(),
      sequence: this.entries.length + 1,
      moduleCode: params.moduleCode,
      aggregateId: params.aggregateId,
      actionCode: params.actionCode,
      state: "applied",
      reversible: params.reversible ?? true,
    };
    this.entries.push(entry);
    this.cursor = this.entries.length - 1;
    return entry;
  }

  public undo(): JournalActionEntry | undefined {
    if (this.cursor < 0) return undefined;
    const current = this.entries[this.cursor];
    if (!current || !current.reversible) return undefined;
    const undone: JournalActionEntry = { ...current, state: "undone" };
    this.entries[this.cursor] = undone;
    this.cursor -= 1;
    return undone;
  }

  public redo(): JournalActionEntry | undefined {
    const nextIdx = this.cursor + 1;
    if (nextIdx >= this.entries.length) return undefined;
    const target = this.entries[nextIdx];
    if (!target) return undefined;
    const redone: JournalActionEntry = { ...target, state: "redone" };
    this.entries[nextIdx] = redone;
    this.cursor = nextIdx;
    return redone;
  }

  public list(): readonly JournalActionEntry[] {
    return [...this.entries];
  }
}
