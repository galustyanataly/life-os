import { lifeOsDb, type OutboxQueueItem, type SliceEntityRecord } from "./dexie-bridge";

export interface DriveSnapshotManifest {
  version: "1.1.4-stage17";
  exported_at: string;
  sha256_lite: string;
  entity_count: number;
  entities: SliceEntityRecord[];
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function buildEncryptedSnapshotBundle(passphrase: string): Promise<string> {
  const entities = await lifeOsDb.slice_entities.toArray();
  const canonical = JSON.stringify(entities);
  const sha256_lite = await sha256Hex(canonical);
  const manifest: DriveSnapshotManifest = {
    version: "1.1.4-stage17",
    exported_at: new Date().toISOString(),
    sha256_lite,
    entity_count: entities.length,
    entities,
  };
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(manifest)),
  );
  return JSON.stringify({
    alg: "AES-256-GCM",
    salt: Array.from(salt),
    iv: Array.from(iv),
    ciphertext: Array.from(new Uint8Array(cipher)),
  });
}

export async function restoreEncryptedSnapshotBundle(
  bundleJson: string,
  passphrase: string,
): Promise<number> {
  const parsed = JSON.parse(bundleJson) as {
    salt: number[];
    iv: number[];
    ciphertext: number[];
  };
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: new Uint8Array(parsed.salt), iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(parsed.iv) },
    key,
    new Uint8Array(parsed.ciphertext),
  );
  const manifest = JSON.parse(new TextDecoder().decode(plain)) as DriveSnapshotManifest;
  const computedHash = await sha256Hex(JSON.stringify(manifest.entities));
  if (computedHash !== manifest.sha256_lite) {
    throw new Error("SHA-256 mismatch on snapshot restore");
  }
  await lifeOsDb.transaction("rw", lifeOsDb.slice_entities, async () => {
    await lifeOsDb.slice_entities.clear();
    await lifeOsDb.slice_entities.bulkPut(manifest.entities);
  });
  return manifest.entities.length;
}

export async function listPendingOutbox(): Promise<OutboxQueueItem[]> {
  return lifeOsDb.system_outbox_queue.where("status").equals("pending").toArray();
}
