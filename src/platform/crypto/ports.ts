import type { OpaqueCode, UUID } from "../../shared/types";
export interface CryptoAssociatedData {
  readonly purpose: "entity" | "outbox" | "setting" | "conflict" | "journal" | "applied-result";
  readonly recordId: UUID;
  readonly moduleCode: OpaqueCode;
  readonly entityCode: OpaqueCode;
  readonly schemaVersion: number;
}
export interface CipherEnvelope {
  readonly cryptoVersion: number;
  readonly keyVersion: string;
  readonly nonce: ArrayBuffer;
  readonly ciphertext: ArrayBuffer;
}
export interface EntityPayloadCryptoPort {
  encrypt(plaintext: Uint8Array, aad: CryptoAssociatedData): Promise<CipherEnvelope>;
  decrypt(envelope: CipherEnvelope, aad: CryptoAssociatedData): Promise<Uint8Array>;
}
export interface BlindIndexContext {
  readonly storeCode: OpaqueCode;
  readonly fieldCode: OpaqueCode;
}
export interface BlindIndexDigest {
  readonly digest: string;
  readonly keyVersion: string;
}
export interface BlindIndexCryptoPort {
  createDigest(normalizedValue: string, context: BlindIndexContext): Promise<BlindIndexDigest>;
}
