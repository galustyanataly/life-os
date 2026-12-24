import type { OpaqueCode, UUID } from "../../shared/types";
import { asOpaqueCode, asUUID, createUUID } from "../../shared/types";
import type {
  CipherEnvelope,
  CryptoAssociatedData,
  EntityPayloadCryptoPort,
} from "../crypto/ports";
import { assertCipherEnvelope, decodeJson, encodeJson } from "../crypto/serialization";
import type { DriveFileMeta, GoogleDriveAdapter } from "../drive/DriveAdapter";

export type SegmentTier = "active" | "archive";

export interface SyncLogEntry {
  readonly deviceId: UUID;
  readonly sequence: number;
  readonly transactionId: UUID;
  readonly idempotencyKey: string;
  readonly eventCode: OpaqueCode;
  readonly ownerModuleCode: OpaqueCode;
  readonly aggregateTypeCode: OpaqueCode;
  readonly aggregateId: UUID;
  readonly schemaVersion: number;
  readonly tier: SegmentTier;
  readonly recordedAt: string;
  readonly payload: CipherEnvelope;
}

export interface SnapshotManifest {
  readonly snapshotId: UUID;
  readonly createdAt: string;
  readonly schemaVersion: number;
  readonly cryptoVersion: number;
  readonly keyVersion: string;
  readonly vectorCoverage: Readonly<Record<string, number>>;
  readonly activeBatchNames: readonly string[];
  readonly archiveBatchNames: readonly string[];
  readonly checksumAlgorithm: "SHA-256";
  readonly checksumHex: string;
}

export interface SyncEngineConfig {
  readonly deviceId: UUID;
  readonly crypto: EntityPayloadCryptoPort;
  readonly drive: GoogleDriveAdapter;
  readonly systemFolderId: string;
  readonly activeCutoffDays?: number;
  readonly now?: () => Date;
}

export interface CompactionResult {
  readonly activeKept: number;
  readonly archivedMoved: number;
  readonly batchName: string;
}

export interface ConflictRecord {
  readonly conflictId: UUID;
  readonly aggregateId: UUID;
  readonly moduleCode: OpaqueCode;
  readonly entityCode: OpaqueCode;
  readonly localSequence: number;
  readonly remoteSequence: number;
  readonly status: "open" | "resolved";
  readonly resolution?: "keep_local" | "accept_remote";
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export class SyncEngine {
  private readonly cfg: SyncEngineConfig;
  private readonly activeCutoffMs: number;
  private readonly localLog: SyncLogEntry[] = [];
  private readonly appliedKeys = new Set<string>();
  private readonly vectorCoverage = new Map<string, number>();
  private readonly conflicts = new Map<string, ConflictRecord>();

  public constructor(config: SyncEngineConfig) {
    this.cfg = config;
    const cutoffDays = config.activeCutoffDays ?? 90;
    this.activeCutoffMs = cutoffDays * 24 * 60 * 60 * 1000;
    this.vectorCoverage.set(String(config.deviceId), 0);
  }

  public classifyTier(recordedAtIso: string): SegmentTier {
    const nowMs = (this.cfg.now ? this.cfg.now() : new Date()).getTime();
    const entryMs = Date.parse(recordedAtIso);
    if (!Number.isFinite(entryMs)) return "active";
    return nowMs - entryMs > this.activeCutoffMs ? "archive" : "active";
  }

  public async appendEntry(params: {
    readonly idempotencyKey: string;
    readonly eventCode: OpaqueCode;
    readonly ownerModuleCode: OpaqueCode;
    readonly aggregateTypeCode: OpaqueCode;
    readonly aggregateId: UUID;
    readonly schemaVersion: number;
    readonly payload: unknown;
    readonly recordedAt?: string;
  }): Promise<{ readonly entry: SyncLogEntry; readonly duplicate: boolean }> {
    const existing = this.localLog.find((e) => e.idempotencyKey === params.idempotencyKey);
    if (existing) {
      return { entry: existing, duplicate: true };
    }

    const deviceKey = String(this.cfg.deviceId);
    const nextSeq = (this.vectorCoverage.get(deviceKey) ?? 0) + 1;
    const txId = createUUID();
    const recordedAt =
      params.recordedAt ?? (this.cfg.now ? this.cfg.now() : new Date()).toISOString();
    const aad: CryptoAssociatedData = {
      purpose: "outbox",
      recordId: txId,
      moduleCode: asOpaqueCode(String(params.ownerModuleCode)),
      entityCode: asOpaqueCode(String(params.aggregateTypeCode)),
      schemaVersion: params.schemaVersion,
    };
    const envelope = await this.cfg.crypto.encrypt(encodeJson(params.payload), aad);
    assertCipherEnvelope(envelope);

    const entry: SyncLogEntry = {
      deviceId: this.cfg.deviceId,
      sequence: nextSeq,
      transactionId: txId,
      idempotencyKey: params.idempotencyKey,
      eventCode: params.eventCode,
      ownerModuleCode: params.ownerModuleCode,
      aggregateTypeCode: params.aggregateTypeCode,
      aggregateId: asUUID(String(params.aggregateId)),
      schemaVersion: params.schemaVersion,
      tier: this.classifyTier(recordedAt),
      recordedAt,
      payload: envelope,
    };

    this.localLog.push(entry);
    this.vectorCoverage.set(deviceKey, nextSeq);
    return { entry, duplicate: false };
  }

  public async pushBatch(
    batchIndex: number,
    tier: SegmentTier,
  ): Promise<{ readonly uploaded: DriveFileMeta; readonly entryCount: number }> {
    const entries = this.localLog.filter((e) => e.tier === tier);
    const serialized = encodeJson(
      entries.map((e) => ({
        deviceId: e.deviceId,
        sequence: e.sequence,
        transactionId: e.transactionId,
        idempotencyKey: e.idempotencyKey,
        eventCode: e.eventCode,
        ownerModuleCode: e.ownerModuleCode,
        aggregateTypeCode: e.aggregateTypeCode,
        aggregateId: e.aggregateId,
        schemaVersion: e.schemaVersion,
        tier: e.tier,
        recordedAt: e.recordedAt,
        keyVersion: e.payload.keyVersion,
        cryptoVersion: e.payload.cryptoVersion,
      })),
    );
    const batchName = `${String(this.cfg.deviceId).slice(0, 8)}-${tier}-b${batchIndex}.lifeos.enc`;
    const uploaded = await this.cfg.drive.uploadImmutableBatch(
      batchName,
      this.cfg.systemFolderId,
      serialized,
      {
        kind: "sync-batch",
        tier,
        deviceId: String(this.cfg.deviceId),
        batchIndex: String(batchIndex),
      },
    );
    return { uploaded, entryCount: entries.length };
  }

  public applyRemoteEntries(entries: readonly SyncLogEntry[]): {
    readonly applied: number;
    readonly deduplicated: number;
    readonly conflictsOpened: number;
  } {
    let applied = 0;
    let deduplicated = 0;
    let conflictsOpened = 0;

    for (const remote of entries) {
      if (this.appliedKeys.has(remote.idempotencyKey)) {
        deduplicated += 1;
        continue;
      }
      const localLatest = [...this.localLog]
        .reverse()
        .find((e) => e.aggregateId === remote.aggregateId && e.deviceId !== remote.deviceId);

      if (localLatest && localLatest.sequence >= remote.sequence) {
        const conflictId = createUUID();
        this.conflicts.set(String(remote.aggregateId), {
          conflictId,
          aggregateId: remote.aggregateId,
          moduleCode: remote.ownerModuleCode,
          entityCode: remote.aggregateTypeCode,
          localSequence: localLatest.sequence,
          remoteSequence: remote.sequence,
          status: "open",
        });
        conflictsOpened += 1;
        continue;
      }

      this.appliedKeys.add(remote.idempotencyKey);
      this.localLog.push(remote);
      const devKey = String(remote.deviceId);
      const prevSeq = this.vectorCoverage.get(devKey) ?? 0;
      if (remote.sequence > prevSeq) {
        this.vectorCoverage.set(devKey, remote.sequence);
      }
      applied += 1;
    }

    return { applied, deduplicated, conflictsOpened };
  }

  public resolveConflict(
    aggregateId: UUID,
    resolution: "keep_local" | "accept_remote",
  ): ConflictRecord | undefined {
    const rec = this.conflicts.get(String(aggregateId));
    if (!rec) return undefined;
    const resolved: ConflictRecord = { ...rec, status: "resolved", resolution };
    this.conflicts.set(String(aggregateId), resolved);
    return resolved;
  }

  public openConflicts(): readonly ConflictRecord[] {
    return [...this.conflicts.values()].filter((c) => c.status === "open");
  }

  public compactSegments(batchIndex: number): CompactionResult {
    let activeKept = 0;
    let archivedMoved = 0;
    for (let i = 0; i < this.localLog.length; i += 1) {
      const current = this.localLog[i];
      if (!current) continue;
      const nextTier = this.classifyTier(current.recordedAt);
      if (nextTier === "archive") {
        if (current.tier !== "archive") {
          this.localLog[i] = { ...current, tier: "archive" };
        }
        archivedMoved += 1;
      } else {
        activeKept += 1;
      }
    }
    return {
      activeKept,
      archivedMoved,
      batchName: `compact-${batchIndex}.lifeos.enc`,
    };
  }

  public async createSnapshotManifest(
    snapshotIndex: number,
    keyVersion: string,
  ): Promise<{ readonly manifest: SnapshotManifest; readonly uploaded: DriveFileMeta }> {
    const activeBatchNames = this.localLog
      .filter((e) => e.tier === "active")
      .map((e) => `${String(e.deviceId).slice(0, 8)}-active.lifeos.enc`);
    const archiveBatchNames = this.localLog
      .filter((e) => e.tier === "archive")
      .map((e) => `${String(e.deviceId).slice(0, 8)}-archive.lifeos.enc`);

    const coverageObj: Record<string, number> = {};
    for (const [k, v] of this.vectorCoverage.entries()) {
      coverageObj[k] = v;
    }

    const bodyBytes = encodeJson({
      snapshotIndex,
      vectorCoverage: coverageObj,
      activeCount: activeBatchNames.length,
      archiveCount: archiveBatchNames.length,
    });
    const checksumHex = await computeSha256Hex(bodyBytes);

    const manifest: SnapshotManifest = {
      snapshotId: createUUID(),
      createdAt: (this.cfg.now ? this.cfg.now() : new Date()).toISOString(),
      schemaVersion: 2,
      cryptoVersion: 1,
      keyVersion,
      vectorCoverage: coverageObj,
      activeBatchNames: [...new Set(activeBatchNames)],
      archiveBatchNames: [...new Set(archiveBatchNames)],
      checksumAlgorithm: "SHA-256",
      checksumHex,
    };

    const manifestBytes = encodeJson(manifest);
    const uploaded = await this.cfg.drive.uploadImmutableBatch(
      `snapshot-${snapshotIndex}.manifest.json`,
      this.cfg.systemFolderId,
      manifestBytes,
      { kind: "snapshot-manifest", snapshotIndex: String(snapshotIndex) },
    );

    return { manifest, uploaded };
  }

  public async restorePayload(entry: SyncLogEntry): Promise<unknown> {
    const aad: CryptoAssociatedData = {
      purpose: "outbox",
      recordId: entry.transactionId,
      moduleCode: entry.ownerModuleCode,
      entityCode: entry.aggregateTypeCode,
      schemaVersion: entry.schemaVersion,
    };
    const plain = await this.cfg.crypto.decrypt(entry.payload, aad);
    return decodeJson(plain, (v): asserts v is unknown => {
      if (v === undefined) throw new TypeError("Empty restored payload.");
    });
  }

  public getVectorCoverage(): Readonly<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.vectorCoverage.entries()) out[k] = v;
    return out;
  }

  public entriesByTier(tier: SegmentTier): readonly SyncLogEntry[] {
    return this.localLog.filter((e) => e.tier === tier);
  }
}
