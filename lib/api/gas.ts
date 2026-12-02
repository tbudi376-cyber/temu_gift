import type {
  ApiErrorCode,
  ApiResponse,
  CheckSlugResult,
  CreateOrderResult,
  DeletePhotoResult,
  GetGiftResult,
  GetOrderResult,
  GetPreviewResult,
  GiftApi,
  PingResult,
  PublicConfigData,
  ReportResult,
  SaveOrderInput,
  SaveOrderResult,
  SubmitOrderResult,
  TrackOrderResult,
  UnlockResult,
  UploadPaymentProofResult,
  UploadPhotoResult,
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

function pickAuthCredential(input: {
  token?: string;
  adminSig?: string;
}): Record<string, string> {
  if (input.adminSig) {
    return { adminSig: input.adminSig };
  }
  if (input.token) {
    return { token: input.token };
  }
  return {};
}

function pickOrderMutationFields(
  input: Omit<SaveOrderInput, "orderCode" | "token" | "adminSig">,
): Record<string, unknown> {
  return {
    ...(input.buyerName !== undefined ? { buyerName: input.buyerName } : {}),
    ...(input.buyerWhatsapp !== undefined
      ? { buyerWhatsapp: input.buyerWhatsapp }
      : {}),
    ...(input.theme !== undefined ? { theme: input.theme } : {}),
    ...(input.content !== undefined ? { content: input.content } : {}),
    ...(input.customSlug !== undefined
      ? { customSlug: input.customSlug }
      : {}),
    ...(input.password !== undefined ? { password: input.password } : {}),
    ...(input.passwordHint !== undefined
      ? { passwordHint: input.passwordHint }
      : {}),
    ...(input.clearPassword !== undefined
      ? { clearPassword: input.clearPassword }
      : {}),
  };
}

function buildImageUploadPayload(input: {
  orderCode: string;
  token?: string;
  adminSig?: string;
  filename: string;
  mime: string;
  dataBase64: string;
}): Record<string, unknown> {
  return {
    orderCode: input.orderCode,
    ...pickAuthCredential(input),
    filename: input.filename,
    mime: input.mime,
    dataBase64: input.dataBase64,
  };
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
    createOrder: (input) =>
      postAction<CreateOrderResult>("createOrder", {
        templateId: input.templateId,
        ...(input.turnstileToken
          ? { turnstileToken: input.turnstileToken }
          : {}),
        ...(input.honeypot !== undefined ? { honeypot: input.honeypot } : {}),
      }),
    getOrder: (input) =>
      postAction<GetOrderResult>("getOrder", {
        orderCode: input.orderCode,
        ...pickAuthCredential(input),
      }),
    saveOrder: (input) =>
      postAction<SaveOrderResult>("saveOrder", {
        orderCode: input.orderCode,
        ...pickAuthCredential(input),
        ...pickOrderMutationFields(input),
      }),
    submitOrder: (input) =>
      postAction<SubmitOrderResult>("submitOrder", {
        orderCode: input.orderCode,
        ...(input.token ? { token: input.token } : {}),
        acceptedTerms: input.acceptedTerms,
        ...pickOrderMutationFields(input),
      }),
    uploadPhoto: (input) =>
      postAction<UploadPhotoResult>(
        "uploadPhoto",
        buildImageUploadPayload(input),
      ),
    deletePhoto: (input) =>
      postAction<DeletePhotoResult>("deletePhoto", {
        orderCode: input.orderCode,
        ...pickAuthCredential(input),
        assetId: input.assetId,
      }),
    uploadPaymentProof: (input) =>
      postAction<UploadPaymentProofResult>(
        "uploadPaymentProof",
        buildImageUploadPayload(input),
      ),
    track: (input) =>
      postAction<TrackOrderResult>("track", {
        orderCode: input.orderCode,
      }),
    getPreview: (input) =>
      postAction<GetPreviewResult>("getPreview", {
        orderCode: input.orderCode,
        ...pickAuthCredential(input),
      }),
    checkSlugAvailability: (input) =>
      postAction<CheckSlugResult>("checkSlugAvailability", {
        slug: input.slug,
        ...(input.excludeOrderCode
          ? { excludeOrderCode: input.excludeOrderCode }
          : {}),
        ...pickAuthCredential(input),
      }),
    report: (input) =>
      postAction<ReportResult>("report", {
        publicId: input.publicId,
        reason: input.reason,
        ...(input.note !== undefined ? { note: input.note } : {}),
        ...(input.turnstileToken ? { turnstileToken: input.turnstileToken } : {}),
        ...(input.honeypot !== undefined ? { honeypot: input.honeypot } : {}),
      }),
  };
}
