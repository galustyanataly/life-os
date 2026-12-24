import Dexie, { type Table } from "dexie";
import type { PersistedJournalRow } from "../journal";
import type { ConflictRecord } from "../sync";

export interface AppliedOperationRow {
  readonly idempotencyKey: string;
  readonly appliedAt: string;
  readonly moduleCode: string;
}

export interface SliceEntityRow {
  readonly id: string;
  readonly moduleCode: string;
  readonly title: string;
  readonly updatedAt: string;
}

export interface OutboxQueueRow {
  readonly idempotencyKey: string;
  readonly moduleCode: string;
  readonly aggregateId: string;
  readonly eventCode: string;
  readonly queuedAt: string;
  readonly status: "pending" | "synced";
}

export interface SnapshotHistoryRow {
  readonly snapshotId: string;
  readonly snapshotIndex: number;
  readonly createdAt: string;
  readonly keyVersion: string;
  readonly checksumHex: string;
  readonly activeBatchCount: number;
  readonly archiveBatchCount: number;
}

export interface EntityUndoSnapshotRow {
  readonly actionId: string;
  readonly aggregateId: string;
  readonly moduleCode: string;
  readonly previousRow: SliceEntityRow | null;
  readonly nextRow: SliceEntityRow | null;
}

export class LifeOSDatabase extends Dexie {
  public readonly system_action_journal!: Table<PersistedJournalRow, string>;
  public readonly system_conflicts!: Table<ConflictRecord, string>;
  public readonly system_applied_operations!: Table<AppliedOperationRow, string>;
  public readonly slice_entities!: Table<SliceEntityRow, string>;
  public readonly system_outbox_queue!: Table<OutboxQueueRow, string>;
  public readonly system_snapshot_history!: Table<SnapshotHistoryRow, string>;
  public readonly system_entity_undo_snapshots!: Table<EntityUndoSnapshotRow, string>;

  public constructor(name = "life_os_v1_stage14") {
    super(name);
    this.version(1).stores({
      system_action_journal: "actionId, sequence, moduleCode, aggregateId",
      system_conflicts: "aggregateId, status, moduleCode",
      system_applied_operations: "idempotencyKey, moduleCode, appliedAt",
      slice_entities: "id, moduleCode, updatedAt",
    });
    this.version(2).stores({
      system_action_journal: "actionId, sequence, moduleCode, aggregateId",
      system_conflicts: "aggregateId, status, moduleCode",
      system_applied_operations: "idempotencyKey, moduleCode, appliedAt",
      slice_entities: "id, moduleCode, updatedAt",
      system_outbox_queue: "idempotencyKey, moduleCode, status, queuedAt",
    });
    this.version(3).stores({
      system_action_journal: "actionId, sequence, moduleCode, aggregateId",
      system_conflicts: "aggregateId, status, moduleCode",
      system_applied_operations: "idempotencyKey, moduleCode, appliedAt",
      slice_entities: "id, moduleCode, updatedAt",
      system_outbox_queue: "idempotencyKey, moduleCode, status, queuedAt",
      system_snapshot_history: "snapshotId, snapshotIndex, createdAt",
    });
    this.version(4).stores({
      system_action_journal: "actionId, sequence, moduleCode, aggregateId",
      system_conflicts: "aggregateId, status, moduleCode",
      system_applied_operations: "idempotencyKey, moduleCode, appliedAt",
      slice_entities: "id, moduleCode, updatedAt",
      system_outbox_queue: "idempotencyKey, moduleCode, status, queuedAt",
      system_snapshot_history: "snapshotId, snapshotIndex, createdAt",
      system_entity_undo_snapshots: "actionId, aggregateId, moduleCode",
    });
  }
}
