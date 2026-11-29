import type {
  ApiErrorCode,
  ApiResponse,
  GetGiftResult,
  GiftApi,
  PingResult,
  PublicConfigData,
  UnlockResult,
  ViewResult,
} from "./types";

const KNOWN_ERROR_CODES = new Set<ApiErrorCode>([
  "INVALID_INPUT",
  "NOT_FOUND",
  "FORBIDDEN",
  "LOCKED",
  "EXPIRED",
  "SUSPENDED",
  "RATE_LIMITED",
  "SERVER_BUSY",
  "INTERNAL",
]);

function normalizeErrorCode(value: unknown): ApiErrorCode {
  if (typeof value === "string" && KNOWN_ERROR_CODES.has(value as ApiErrorCode)) {
    return value as ApiErrorCode;
  }
  return "INTERNAL";
}

function isApiResponse<T>(value: unknown): value is ApiResponse<T> {
  if (typeof value !== "object" || value === null || !("ok" in value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (obj.ok === true && "data" in obj) {
    return true;
  }
  if (
    obj.ok === false &&
    typeof obj.error === "object" &&
    obj.error !== null &&
    "code" in obj.error &&
    "message" in obj.error
  ) {
    return true;
  }
  return false;
}

export function createGasApi(explicitUrl?: string): GiftApi {
  async function postAction<T>(
    action: string,
    payload: Record<string, unknown> = {},
  ): Promise<ApiResponse<T>> {
    const apiUrl = (explicitUrl ?? process.env.NEXT_PUBLIC_API_URL ?? "").trim();
    if (!apiUrl) {
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message:
            "URL API belum diatur. Atur NEXT_PUBLIC_API_URL atau isi URL /exec override sebelum memanggil layanan.",
        },
      };
    }

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({ action, ...payload }),
        redirect: "follow",
      });

      const rawText = await response.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: `Respons server bukan JSON yang valid (HTTP ${response.status}).`,
          },
        };
      }

      if (!isApiResponse<T>(parsed)) {
        return {
          ok: false,
          error: {
            code: "INTERNAL",
            message: "Bentuk amplop respons API tidak sesuai kontrak.",
          },
        };
      }

      if (!parsed.ok) {
        return {
          ok: false,
          error: {
            code: normalizeErrorCode(parsed.error.code),
            message: String(
              parsed.error.message || "Terjadi kesalahan pada server.",
            ),
          },
        };
      }

      return parsed;
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Kesalahan jaringan.";
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: `Gagal menghubungi server API: ${detail}`,
        },
      };
    }
  }

  return {
    ping: () => postAction<PingResult>("ping"),
    getPublicConfig: () => postAction<PublicConfigData>("getPublicConfig"),
    getGift: (input) =>
      postAction<GetGiftResult>("getGift", {
        slug: input.slug,
        ...(input.unlockToken ? { unlockToken: input.unlockToken } : {}),
      }),
    unlock: (input) =>
      postAction<UnlockResult>("unlock", {
        slug: input.slug,
        password: input.password,
      }),
    view: (input) =>
      postAction<ViewResult>("view", {
        publicId: input.publicId,
        viewerKey: input.viewerKey,
      }),
  };
}
