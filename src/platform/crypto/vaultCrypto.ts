import { VaultAuthError, VaultLockedError } from "../../shared/errors";
import type { OpaqueCode, UUID } from "../../shared/types";
import type {
  BlindIndexContext,
  BlindIndexCryptoPort,
  BlindIndexDigest,
  CipherEnvelope,
  CryptoAssociatedData,
  EntityPayloadCryptoPort,
} from "./ports";
import { assertCipherEnvelope, toArrayBuffer } from "./serialization";
export interface WrappedKeyRecord {
  readonly kdf: "PBKDF2-SHA-256";
  readonly iterations: number;
  readonly saltBase64: string;
  readonly nonceBase64: string;
  readonly wrappedKeyBase64: string;
}
export interface VaultManifest {
  readonly vaultId: UUID;
  readonly version: 1;
  readonly keyVersion: string;
  readonly createdAt: string;
  readonly passphraseWrappedDek: WrappedKeyRecord;
  readonly recoveryWrappedDek: WrappedKeyRecord;
  readonly blindIndexSaltBase64: string;
}
export interface RecoveryKit {
  readonly format: "lifeos-recovery-kit-v1";
  readonly vaultId: UUID;
  readonly keyVersion: string;
  readonly recoveryKeyBase64: string;
}
const DEFAULT_ITERATIONS = 310_000;
function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.byteLength; i += 1) bin += String.fromCharCode(bytes[i] ?? 0);
  return btoa(bin);
}
function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}
function encodeAad(aad: CryptoAssociatedData): Uint8Array {
  return new TextEncoder().encode(
    `lifeos-v1|${aad.purpose}|${aad.moduleCode}|${aad.entityCode}|${aad.schemaVersion}|${aad.recordId}`,
  );
}
async function deriveKek(secret: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: toArrayBuffer(salt), iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-KW", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
}
async function wrapDek(
  dek: CryptoKey,
  secret: string,
  iterations = DEFAULT_ITERATIONS,
): Promise<WrappedKeyRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const kek = await deriveKek(secret, salt, iterations);
  const wrapped = await crypto.subtle.wrapKey("raw", dek, kek, "AES-KW");
  return {
    kdf: "PBKDF2-SHA-256",
    iterations,
    saltBase64: bytesToBase64(salt),
    nonceBase64: "",
    wrappedKeyBase64: bytesToBase64(new Uint8Array(wrapped)),
  };
}
async function unwrapDek(record: WrappedKeyRecord, secret: string): Promise<CryptoKey> {
  const salt = base64ToBytes(record.saltBase64);
  const kek = await deriveKek(secret, salt, record.iterations);
  const rawWrapped = toArrayBuffer(base64ToBytes(record.wrappedKeyBase64));
  return crypto.subtle.unwrapKey(
    "raw",
    rawWrapped,
    kek,
    "AES-KW",
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
}
export class VaultSession implements EntityPayloadCryptoPort, BlindIndexCryptoPort {
  public readonly manifest: VaultManifest;
  private dek: CryptoKey | null;
  private hmacKey: CryptoKey | null;
  private constructor(manifest: VaultManifest, dek: CryptoKey, hmacKey: CryptoKey) {
    this.manifest = manifest;
    this.dek = dek;
    this.hmacKey = hmacKey;
  }
  public get isUnlocked(): boolean {
    return this.dek !== null && this.hmacKey !== null;
  }
  public lock(): void {
    this.dek = null;
    this.hmacKey = null;
  }
  public static async create(vaultId: UUID, passphrase: string, iterations = DEFAULT_ITERATIONS) {
    const keyVersion = "kv1";
    const dek = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
      "encrypt",
      "decrypt",
    ]);
    const recoveryKeyBase64 = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)));
    const blindIndexSalt = crypto.getRandomValues(new Uint8Array(32));
    const passphraseWrappedDek = await wrapDek(dek, passphrase, iterations);
    const recoveryWrappedDek = await wrapDek(dek, recoveryKeyBase64, iterations);
    const manifest: VaultManifest = {
      vaultId,
      version: 1,
      keyVersion,
      createdAt: new Date().toISOString(),
      passphraseWrappedDek,
      recoveryWrappedDek,
      blindIndexSaltBase64: bytesToBase64(blindIndexSalt),
    };
    const hmacKey = await VaultSession.deriveHmacKey(dek, blindIndexSalt);
    return {
      session: new VaultSession(manifest, dek, hmacKey),
      recoveryKit: { format: "lifeos-recovery-kit-v1", vaultId, keyVersion, recoveryKeyBase64 },
    };
  }
  public static async unlockWithPassphrase(manifest: VaultManifest, passphrase: string) {
    try {
      const dek = await unwrapDek(manifest.passphraseWrappedDek, passphrase);
      const hmacKey = await VaultSession.deriveHmacKey(
        dek,
        base64ToBytes(manifest.blindIndexSaltBase64),
      );
      return new VaultSession(manifest, dek, hmacKey);
    } catch {
      throw new VaultAuthError("Invalid passphrase");
    }
  }
  public static async unlockWithRecoveryKit(manifest: VaultManifest, kit: RecoveryKit) {
    if (kit.format !== "lifeos-recovery-kit-v1" || kit.vaultId !== manifest.vaultId)
      throw new VaultAuthError("Invalid recovery kit");
    try {
      const dek = await unwrapDek(manifest.recoveryWrappedDek, kit.recoveryKeyBase64);
      const hmacKey = await VaultSession.deriveHmacKey(
        dek,
        base64ToBytes(manifest.blindIndexSaltBase64),
      );
      return new VaultSession(manifest, dek, hmacKey);
    } catch {
      throw new VaultAuthError("Recovery failed");
    }
  }
  private static async deriveHmacKey(dek: CryptoKey, salt: Uint8Array) {
    const rawDek = await crypto.subtle.exportKey("raw", dek);
    const hkdfKey = await crypto.subtle.importKey("raw", rawDek, "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: toArrayBuffer(salt),
        info: new TextEncoder().encode("lifeos-blind-index-v1"),
      },
      hkdfKey,
      { name: "HMAC", hash: "SHA-256", length: 256 },
      false,
      ["sign"],
    );
  }
  public async encrypt(plaintext: Uint8Array, aad: CryptoAssociatedData): Promise<CipherEnvelope> {
    if (!this.dek) throw new VaultLockedError("Vault locked");
    const nonce = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: toArrayBuffer(nonce), additionalData: toArrayBuffer(encodeAad(aad)) },
      this.dek,
      toArrayBuffer(plaintext),
    );
    return {
      cryptoVersion: 1,
      keyVersion: this.manifest.keyVersion,
      nonce: toArrayBuffer(nonce),
      ciphertext: encrypted,
    };
  }
  public async decrypt(envelope: CipherEnvelope, aad: CryptoAssociatedData): Promise<Uint8Array> {
    if (!this.dek) throw new VaultLockedError("Vault locked");
    assertCipherEnvelope(envelope);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: envelope.nonce, additionalData: toArrayBuffer(encodeAad(aad)) },
      this.dek,
      envelope.ciphertext,
    );
    return new Uint8Array(decrypted);
  }
  public async createDigest(
    normalizedValue: string,
    context: BlindIndexContext,
  ): Promise<BlindIndexDigest> {
    if (!this.hmacKey) throw new VaultLockedError("Vault locked");
    const msg = new TextEncoder().encode(
      `${context.storeCode as OpaqueCode}:${context.fieldCode as OpaqueCode}:${normalizedValue}`,
    );
    const sig = await crypto.subtle.sign("HMAC", this.hmacKey, toArrayBuffer(msg));
    const digest = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return { digest, keyVersion: this.manifest.keyVersion };
  }
}
