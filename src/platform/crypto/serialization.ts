import type { CipherEnvelope } from "./ports";
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
export function encodeJson(value: unknown): Uint8Array {
  const json = JSON.stringify(value);
  if (typeof json !== "string") throw new TypeError("Cannot serialize JSON.");
  return encoder.encode(json);
}
export function decodeJson<T>(
  bytes: Uint8Array,
  validate: (value: unknown) => asserts value is T,
): T {
  const parsed: unknown = JSON.parse(decoder.decode(bytes));
  validate(parsed);
  return parsed;
}
export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}
const lenGetter = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength")?.get;
export function getArrayBufferByteLength(value: unknown): number | undefined {
  if (typeof value !== "object" || value === null || typeof lenGetter !== "function")
    return undefined;
  try {
    return lenGetter.call(value) as number;
  } catch {
    return undefined;
  }
}
export function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return getArrayBufferByteLength(value) !== undefined;
}
export function assertCipherEnvelope(value: unknown): asserts value is CipherEnvelope {
  if (typeof value !== "object" || value === null)
    throw new TypeError("CipherEnvelope must be object.");
  const c = value as Record<string, unknown>;
  if (!Number.isSafeInteger(c.cryptoVersion) || Number(c.cryptoVersion) < 1)
    throw new TypeError("Invalid cryptoVersion.");
  if (typeof c.keyVersion !== "string" || c.keyVersion.length === 0 || c.keyVersion.length > 64)
    throw new TypeError("Invalid keyVersion.");
  if (!isArrayBuffer(c.nonce) || getArrayBufferByteLength(c.nonce) !== 12)
    throw new TypeError("Nonce must be 12 bytes.");
  if (!isArrayBuffer(c.ciphertext) || getArrayBufferByteLength(c.ciphertext) === 0)
    throw new TypeError("Ciphertext required.");
}
