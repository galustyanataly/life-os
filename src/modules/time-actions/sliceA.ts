import {
  asISODateTime,
  asOpaqueCode,
  createUUID,
  type EntityMeta,
  type ISODateTime,
  type UUID,
} from "../../shared/types";

export interface TaskRecord extends EntityMeta {
  readonly title: string;
  readonly status: "todo" | "doing" | "done";
  readonly dueAt?: ISODateTime | null;
}

export function createTaskRecord(
  title: string,
  nowIso: string,
  idFactory: () => UUID = createUUID,
): TaskRecord {
  const trimmed = title.trim();
  if (!trimmed) throw new TypeError("Task title required.");
  const now = asISODateTime(nowIso);
  return {
    id: idFactory(),
    ownerModule: asOpaqueCode("act"),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    title: trimmed,
    status: "todo",
  };
}

export interface TaskOutboxEnvelope {
  readonly task: TaskRecord;
  readonly idempotencyKey: string;
  readonly eventCode: "evt_task_created";
  readonly operationCode: "op_task_create";
}

export function buildTaskOutboxEnvelope(
  task: TaskRecord,
  idempotencyKey: string,
): TaskOutboxEnvelope {
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) {
    throw new TypeError("Invalid idempotency key.");
  }
  return {
    task,
    idempotencyKey,
    eventCode: "evt_task_created",
    operationCode: "op_task_create",
  };
}
