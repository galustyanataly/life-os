import {
  asISODateTime,
  asOpaqueCode,
  createUUID,
  type EntityMeta,
  type ISODateTime,
  type UUID,
} from "../../shared/types";

export interface HabitRecord extends EntityMeta {
  readonly name: string;
  readonly cadence: "daily" | "weekly";
  readonly streakDays: number;
}

export interface JournalEntryRecord extends EntityMeta {
  readonly body: string;
  readonly moodTag?: string | null;
  readonly entryDate: ISODateTime;
}

export function createHabitRecord(
  name: string,
  cadence: "daily" | "weekly",
  nowIso: string,
  idFactory: () => UUID = createUUID,
): HabitRecord {
  const trimmed = name.trim();
  if (!trimmed) throw new TypeError("Habit name required.");
  const now = asISODateTime(nowIso);
  return {
    id: idFactory(),
    ownerModule: asOpaqueCode("hab"),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    name: trimmed,
    cadence,
    streakDays: 0,
  };
}

export function createJournalEntryRecord(
  body: string,
  nowIso: string,
  idFactory: () => UUID = createUUID,
): JournalEntryRecord {
  const trimmed = body.trim();
  if (!trimmed) throw new TypeError("Journal body required.");
  const now = asISODateTime(nowIso);
  return {
    id: idFactory(),
    ownerModule: asOpaqueCode("jrn"),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    body: trimmed,
    entryDate: now,
  };
}
