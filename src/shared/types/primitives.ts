export type UUID = string & { readonly __brand: "UUID" };
export type ISODateTime = string & { readonly __brand: "ISODateTime" };
export type CurrencyCode = string & { readonly __brand: "CurrencyCode" };
export type OpaqueCode = string & { readonly __brand: "OpaqueCode" };
export function assertIdempotencyKey(value: unknown): asserts value is string {
  if (typeof value !== "string" || !/^[A-Za-z0-9._:-]{16,128}$/.test(value))
    throw new TypeError("Invalid idempotency key.");
}
export interface Money {
  readonly minorUnits: number;
  readonly currency: CurrencyCode;
}
export interface Quantity {
  readonly value: number;
  readonly unit: OpaqueCode;
}
export interface EntityMeta {
  readonly id: UUID;
  readonly ownerModule: OpaqueCode;
  readonly schemaVersion: number;
  readonly createdAt: ISODateTime;
  readonly updatedAt: ISODateTime;
  readonly archivedAt?: ISODateTime | null;
  readonly deletedAt?: ISODateTime | null;
}
export interface EntityRef {
  readonly module: OpaqueCode;
  readonly entityType: OpaqueCode;
  readonly entityId: UUID;
  readonly relationType: OpaqueCode;
}
export function asUUID(value: string): UUID {
  const n = value.toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(n))
    throw new TypeError("Invalid UUID.");
  return n as UUID;
}
export function createUUID(): UUID {
  if (!globalThis.crypto?.randomUUID) throw new Error("crypto.randomUUID unavailable.");
  return globalThis.crypto.randomUUID() as UUID;
}
export function asISODateTime(value: string): ISODateTime {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))
    throw new TypeError("Invalid ISODateTime.");
  return value as ISODateTime;
}
export function asCurrencyCode(value: string): CurrencyCode {
  const n = value.toUpperCase();
  if (!/^[A-Z]{3}$/.test(n)) throw new TypeError("Invalid CurrencyCode.");
  return n as CurrencyCode;
}
export function asOpaqueCode(value: string): OpaqueCode {
  if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(value)) throw new TypeError("Invalid OpaqueCode.");
  return value as OpaqueCode;
}
export function assertEntityMeta(value: unknown): asserts value is EntityMeta {
  if (typeof value !== "object" || value === null)
    throw new TypeError("EntityMeta must be object.");
  const c = value as Record<string, unknown>;
  asUUID(String(c.id ?? ""));
  asOpaqueCode(String(c.ownerModule ?? ""));
  if (!Number.isSafeInteger(c.schemaVersion) || Number(c.schemaVersion) < 1)
    throw new TypeError("Invalid schemaVersion.");
  asISODateTime(String(c.createdAt ?? ""));
  asISODateTime(String(c.updatedAt ?? ""));
}
