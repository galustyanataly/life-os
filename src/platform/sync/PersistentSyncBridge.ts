import type { UUID } from "../../shared/types";
import type {
  AppliedOperationRow,
  LifeOSDatabase,
  OutboxQueueRow,
  SliceEntityRow,
  SnapshotHistoryRow,
} from "../database";
import type { ConflictRecord, SegmentTier, SyncEngine, SyncLogEntry } from "./SyncEngine";

export class PersistentSyncBridge {
  private readonly db: LifeOSDatabase;
  private readonly engine: SyncEngine;

  public constructor(db: LifeOSDatabase, engine: SyncEngine) {
    this.db = db;
    this.engine = engine;
  }

  public async enqueueOutboxOperation(row: OutboxQueueRow): Promise<void> {
    await this.db.system_outbox_queue.put(row);
  }

  public async listPendingOutbox(): Promise<readonly OutboxQueueRow[]> {
    return this.db.system_outbox_queue.where("status").equals("pending").toArray();
  }

  public async markOutboxSynced(keys: readonly string[]): Promise<void> {
    if (keys.length === 0) return;
    const rows = await this.db.system_outbox_queue.bulkGet([...keys]);
    const updated: OutboxQueueRow[] = [];
    for (const row of rows) {
      if (row) updated.push({ ...row, status: "synced" });
    }
    if (updated.length > 0) {
      await this.db.system_outbox_queue.bulkPut(updated);
    }
  }

  public async flushOutboxBatch(
    batchIndex: number,
    tier: SegmentTier,
  ): Promise<{ readonly pushedCount: number; readonly batchName: string }> {
    const pending = await this.listPendingOutbox();
    if (pending.length === 0) {
      return { pushedCount: 0, batchName: "" };
    }
    const pushRes = await this.engine.pushBatch(batchIndex, tier);
    await this.markOutboxSynced(pending.map((r) => r.idempotencyKey));
    return { pushedCount: pending.length, batchName: pushRes.uploaded.name };
  }

  public async createAndPersistSnapshot(
    snapshotIndex: number,
    keyVersion: string,
  ): Promise<SnapshotHistoryRow> {
    const { manifest } = await this.engine.createSnapshotManifest(snapshotIndex, keyVersion);
    const row: SnapshotHistoryRow = {
      snapshotId: String(manifest.snapshotId),
      snapshotIndex,
      createdAt: manifest.createdAt,
      keyVersion: manifest.keyVersion,
      checksumHex: manifest.checksumHex,
      activeBatchCount: manifest.activeBatchNames.length,
      archiveBatchCount: manifest.archiveBatchNames.length,
    };
    await this.db.system_snapshot_history.put(row);
    return row;
  }

  public async listSnapshotHistory(): Promise<readonly SnapshotHistoryRow[]> {
    const rows = await this.db.system_snapshot_history.toArray();
    return [...rows].sort((a, b) => b.snapshotIndex - a.snapshotIndex);
  }

  public async applyRemoteAndPersist(entries: readonly SyncLogEntry[]): Promise<{
    readonly applied: number;
    readonly deduplicated: number;
    readonly conflictsOpened: number;
  }> {
    const result = this.engine.applyRemoteEntries(entries);
    const nowIso = new Date().toISOString();

    const appliedRows: AppliedOperationRow[] = entries.map((e) => ({
      idempotencyKey: e.idempotencyKey,
      appliedAt: nowIso,
      moduleCode: String(e.ownerModuleCode),
    }));
    if (appliedRows.length > 0) {
      await this.db.system_applied_operations.bulkPut(appliedRows);
    }

    const open: readonly ConflictRecord[] = this.engine.openConflicts();
    if (open.length > 0) {
      await this.db.system_conflicts.bulkPut([...open]);
    }

    return result;
  }

  public async resolveConflictAndPersist(
    aggregateId: UUID,
    resolution: "keep_local" | "accept_remote",
  ): Promise<ConflictRecord | undefined> {
    const resolved = this.engine.resolveConflict(aggregateId, resolution);
    if (resolved) {
      await this.db.system_conflicts.put(resolved);
    }
    return resolved;
  }

  public async saveSliceEntity(row: SliceEntityRow): Promise<void> {
    await this.db.slice_entities.put(row);
  }

  public async listSliceEntities(moduleCode?: string): Promise<readonly SliceEntityRow[]> {
    if (moduleCode) {
      return this.db.slice_entities.where("moduleCode").equals(moduleCode).toArray();
    }
    return this.db.slice_entities.toArray();
  }
}
