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
