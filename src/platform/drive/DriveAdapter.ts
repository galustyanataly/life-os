import { DriveAuthError, DriveQuotaError } from "../../shared/errors";
export type DriveConnectionStatus =
  | "not_connected"
  | "connected_in_session"
  | "reconnect_required"
  | "offline"
  | "quota_limited"
  | "permission_required";
export interface DriveFileMeta {
  readonly id: string;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes?: number;
  readonly webViewLink?: string;
  readonly appProperties?: Readonly<Record<string, string>>;
}
export interface DriveHttpClient {
  fetch(url: string, init: RequestInit): Promise<Response>;
}
export interface DriveAuthPort {
  status(): DriveConnectionStatus;
  getToken(): string | null;
  setSessionToken(token: string, expiresInSec: number): void;
  clearSessionToken(nextStatus?: DriveConnectionStatus): void;
}
export class MemoryDriveAuth implements DriveAuthPort {
  private token: string | null = null;
  private expiresAtMs = 0;
  private currentStatus: DriveConnectionStatus = "not_connected";
  public status(): DriveConnectionStatus {
    if (this.token && Date.now() >= this.expiresAtMs) {
      this.token = null;
      this.currentStatus = "reconnect_required";
    }
    return this.currentStatus;
  }
  public getToken(): string | null {
    return this.status() === "connected_in_session" ? this.token : null;
  }
  public setSessionToken(token: string, expiresInSec: number): void {
    this.token = token;
    this.expiresAtMs = Date.now() + Math.max(1, expiresInSec) * 1000;
    this.currentStatus = "connected_in_session";
  }
  public clearSessionToken(nextStatus: DriveConnectionStatus = "not_connected"): void {
    this.token = null;
    this.expiresAtMs = 0;
    this.currentStatus = nextStatus;
  }
}
export class GoogleDriveAdapter {
  private readonly auth: DriveAuthPort;
  private readonly http: DriveHttpClient;
  private readonly baseUrl = "https://www.googleapis.com/drive/v3";
  public constructor(auth: DriveAuthPort, http: DriveHttpClient) {
    this.auth = auth;
    this.http = http;
  }
  public async findByName(name: string, parentId: string): Promise<DriveFileMeta | undefined> {
    const token = this.auth.getToken();
    if (!token) throw new DriveAuthError("Missing token");
    const escaped = name.replace(/'/g, "\\'");
    const q = encodeURIComponent(
      `name = '${escaped}' and '${parentId}' in parents and trashed = false`,
    );
    const res = await this.http.fetch(`${this.baseUrl}/files?q=${q}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 429) throw new DriveQuotaError("Quota exceeded");
    const data = (await res.json()) as { readonly files?: readonly DriveFileMeta[] };
    return data.files?.[0];
  }
  public async uploadImmutableBatch(
    name: string,
    parentId: string,
    bytes: Uint8Array,
    appProperties: Record<string, string>,
  ): Promise<DriveFileMeta> {
    const existing = await this.findByName(name, parentId);
    if (existing) return existing;
    const token = this.auth.getToken();
    if (!token) throw new DriveAuthError("Missing token");
    const meta = JSON.stringify({ name, parents: [parentId], appProperties });
    const payload = new TextEncoder().encode(`${meta}\n${bytes.byteLength}`);
    const res = await this.http.fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
      { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: payload },
    );
    return (await res.json()) as DriveFileMeta;
  }
}
