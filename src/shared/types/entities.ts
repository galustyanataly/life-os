import { assertEntityMeta, type EntityMeta, type OpaqueCode } from "./primitives";
export interface Party extends EntityMeta {
  readonly partyKind: "person" | "organization";
  readonly displayName: string;
}
export function assertParty(value: unknown): asserts value is Party {
  if (typeof value !== "object" || value === null) throw new TypeError("Party must be object.");
  assertEntityMeta(value);
  const c = value as unknown as Record<string, unknown>;
  if (c.partyKind !== "person" && c.partyKind !== "organization")
    throw new TypeError("Invalid partyKind.");
  if (typeof c.displayName !== "string" || c.displayName.trim().length === 0)
    throw new TypeError("displayName required.");
}
export interface EntityTypeDescriptor {
  readonly moduleCode: OpaqueCode;
  readonly entityCode: OpaqueCode;
  readonly schemaVersion: number;
}
