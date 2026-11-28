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

export function okResponse<T>(data: T): ApiResponse<T> {
  return { ok: true, data };
}

export function errorResponse(
  code: ApiErrorCode,
  message: string,
): ApiResponse<never> {
  return { ok: false, error: { code, message } };
}

export type ParseBodyResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; error: ApiError };

export function parseJsonBody(
  raw: string | null | undefined,
): ParseBodyResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT", message: "Body permintaan kosong." },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Body permintaan bukan JSON yang valid.",
      },
    };
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Body permintaan harus berupa objek JSON.",
      },
    };
  }

  return { ok: true, body: parsed as Record<string, unknown> };
}

export type AllowedSpikeMime = "image/jpeg" | "image/png" | "image/webp";

const ALLOWED_SPIKE_MIMES = new Set<AllowedSpikeMime>([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_SPIKE_DECODED_BYTES = 2_500_000; // 2,5 MB untuk uji batas ukuran Spike (b)

export interface ValidatedSpikeUpload {
  filename: string;
  mime: AllowedSpikeMime;
  dataBase64: string;
  estimatedBytes: number;
}

export type SpikeUploadValidationResult =
  | { ok: true; value: ValidatedSpikeUpload }
  | { ok: false; error: ApiError };

function sanitizeFilename(raw: string): string {
  const base = raw.replace(/^.*[/\\]/, "").trim();
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^[_.-]+/, "")
    .replace(/_+(\.[^.]+)$/, "$1");
  return cleaned.slice(0, 80);
}

function estimateBase64Bytes(cleanBase64: string): number {
  const padding = cleanBase64.endsWith("==")
    ? 2
    : cleanBase64.endsWith("=")
      ? 1
      : 0;
  return Math.floor((cleanBase64.length * 3) / 4) - padding;
}

export function validateSpikeUploadPayload(
  input: Record<string, unknown>,
): SpikeUploadValidationResult {
  const rawMime = typeof input.mime === "string" ? input.mime.trim() : "";
  if (!ALLOWED_SPIKE_MIMES.has(rawMime as AllowedSpikeMime)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message:
          "Tipe berkas tidak diizinkan. Gunakan image/jpeg, image/png, atau image/webp.",
      },
    };
  }

  const rawFilename =
    typeof input.filename === "string" ? input.filename.trim() : "";
  const safeFilename = sanitizeFilename(rawFilename);
  if (!safeFilename) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Nama berkas tidak boleh kosong.",
      },
    };
  }

  const rawBase64 =
    typeof input.dataBase64 === "string"
      ? input.dataBase64.replace(/\s+/g, "")
      : "";
  if (!rawBase64 || rawBase64.length % 4 !== 0 || !BASE64_PATTERN.test(rawBase64)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: "Data base64 tidak valid atau kosong.",
      },
    };
  }

  const estimatedBytes = estimateBase64Bytes(rawBase64);
  if (estimatedBytes <= 0 || estimatedBytes > MAX_SPIKE_DECODED_BYTES) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: `Ukuran berkas melebihi batas uji spike (${MAX_SPIKE_DECODED_BYTES} byte).`,
      },
    };
  }

  return {
    ok: true,
    value: {
      filename: safeFilename,
      mime: rawMime as AllowedSpikeMime,
      dataBase64: rawBase64,
      estimatedBytes,
    },
  };
}
