export type ApiErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "LOCKED"
  | "EXPIRED"
  | "SUSPENDED"
  | "RATE_LIMITED"
  | "SERVER_BUSY"
  | "INTERNAL";

export interface ApiError {
  code: ApiErrorCode;
  message: string;
}

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError };

export interface PingResult {
  status: "ok";
  service: string;
  phase: number;
  method: "GET" | "POST";
  timestamp: string;
  serverMs: number;
}

export interface SpikeLatencyResult {
  status: "ok";
  coldStartHint: boolean;
  sheetReadMs: number;
  serverMs: number;
  templateRows: number;
  giftRows: number;
  timestamp: string;
}

export type SpikeImageMime = "image/jpeg" | "image/png" | "image/webp";

export interface SpikeUploadInput {
  spikeKey: string;
  filename: string;
  mime: SpikeImageMime;
  dataBase64: string;
}

export interface SpikeUploadResult {
  fileId: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  thumbnailUrl: string;
  serverMs: number;
}

export interface SpikeCleanupInput {
  spikeKey: string;
  fileIds?: string[];
}

export interface SpikeCleanupResult {
  removedCount: number;
  failedIds: string[];
  serverMs: number;
}

export interface GiftApi {
  ping(): Promise<ApiResponse<PingResult>>;
  spikeLatency(): Promise<ApiResponse<SpikeLatencyResult>>;
  spikeUpload(input: SpikeUploadInput): Promise<ApiResponse<SpikeUploadResult>>;
  spikeCleanup(
    input: SpikeCleanupInput,
  ): Promise<ApiResponse<SpikeCleanupResult>>;
}
