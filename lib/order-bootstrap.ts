import type {
  ApiErrorCode,
  GetOrderResult,
  GiftApi,
  OrderStatus,
  PublicConfigData,
} from "@/lib/api/types";
import { themeConfigSchema } from "@/lib/order-schema";
import type { GiftThemeConfig } from "@/lib/themes";
import { canSubmitWithTurnstile } from "@/lib/turnstile";
import type { AnyGiftContent, RegisteredTemplate } from "@/templates";

export interface StoredActiveDraft {
  orderCode: string;
  manageToken: string;
}

export interface ActiveOrderSession {
  orderCode: string;
  manageToken: string;
  orderStatus: OrderStatus;
  draftExpiresAt: string;
  priceIdr: number;
  initialContent: AnyGiftContent;
  initialTheme: GiftThemeConfig;
  initialBuyerName: string;
  initialBuyerWhatsapp: string;
  initialCustomSlug: string;
  initialHasPassword: boolean;
  initialPasswordHint: string;
  initialPhotos: Array<{ assetId: string; caption: string }>;
  initialPhotoUrls: Record<string, string>;
  isResumedDraft: boolean;
}

export interface OrderDraftStorage {
  readActiveDraft(templateId: string): StoredActiveDraft | null;
  writeActiveDraft(templateId: string, draft: StoredActiveDraft): void;
  clearActiveDraft(templateId: string, orderCode?: string): void;
  clearDraftCache(orderCode: string): void;
}

export type BootstrapInitialOutcome =
  | {
      status: "ready";
      session: ActiveOrderSession;
      config: PublicConfigData | null;
      configWarning: string | null;
    }
  | {
      status: "awaiting_start";
      config: PublicConfigData | null;
      configWarning: string | null;
      notice: string | null;
    }
  | {
      status: "error";
      message: string;
      canAbandonStoredDraft: boolean;
      config: PublicConfigData | null;
      configWarning: string | null;
    };

export type StartOrderOutcome =
  | { ok: true; session: ActiveOrderSession }
  | { ok: false; message: string };

const DEFAULT_THEME: GiftThemeConfig = {
  presetId: "rose",
  motion: "calm",
};

const CONFIG_WARNING_MESSAGE =
  "Daftar musik belum sempat dimuat. Anda tetap dapat mengisi formulir atau memilih tautan Spotify/YouTube.";

const EXPIRED_DRAFT_NOTICE =
  "Draf sebelumnya sudah berakhir atau tidak lagi dapat diedit. Anda dapat memulai draf baru di bawah ini.";

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "draft",
  "awaiting_payment",
  "in_review",
  "active",
  "expired",
  "rejected",
  "deleted",
]);

const TERMINAL_DRAFT_ERROR_CODES = new Set<ApiErrorCode>([
  "NOT_FOUND",
  "FORBIDDEN",
  "EXPIRED",
  "LOCKED",
  "INVALID_INPUT",
  "SUSPENDED",
]);

function getActiveDraftStorageKey(templateId: string): string {
  return `twg_active_draft_${templateId}`;
}

function getDraftCacheKey(orderCode: string): string {
  return `twg_draft_cache_${orderCode}`;
}

/**
 * Membuat adaptor localStorage yang aman saat SSR untuk draf aktif order.
 */
export function createBrowserOrderDraftStorage(): OrderDraftStorage {
  return {
    readActiveDraft(templateId: string): StoredActiveDraft | null {
      if (typeof window === "undefined") {
        return null;
      }
      try {
        const raw = window.localStorage.getItem(
          getActiveDraftStorageKey(templateId),
        );
        if (!raw) {
          return null;
        }
        const parsed = JSON.parse(raw) as Partial<StoredActiveDraft>;
        if (
          typeof parsed?.orderCode === "string" &&
          parsed.orderCode.trim().length > 0 &&
          typeof parsed?.manageToken === "string" &&
          parsed.manageToken.trim().length > 0
        ) {
          return {
            orderCode: parsed.orderCode.trim(),
            manageToken: parsed.manageToken.trim(),
          };
        }
      } catch {
        return null;
      }
      return null;
    },

    writeActiveDraft(templateId: string, draft: StoredActiveDraft): void {
      if (typeof window === "undefined") {
        return;
      }
      try {
        window.localStorage.setItem(
          getActiveDraftStorageKey(templateId),
          JSON.stringify(draft),
        );
      } catch {
        // Abaikan pembatasan penyimpanan lokal pada mode privat peramban.
      }
    },

    clearActiveDraft(templateId: string, orderCode?: string): void {
      if (typeof window === "undefined") {
        return;
      }
      try {
        window.localStorage.removeItem(getActiveDraftStorageKey(templateId));
        if (orderCode && orderCode.trim().length > 0) {
          window.localStorage.removeItem(getDraftCacheKey(orderCode.trim()));
        }
      } catch {
        // Abaikan error penyimpanan lokal.
      }
    },

    clearDraftCache(orderCode: string): void {
      if (typeof window === "undefined" || orderCode.trim().length === 0) {
        return;
      }
      try {
        window.localStorage.removeItem(getDraftCacheKey(orderCode.trim()));
      } catch {
        // Abaikan error penyimpanan lokal.
      }
    },
  };
}

function normalizeOrderStatus(raw: string): OrderStatus {
  if (VALID_ORDER_STATUSES.has(raw as OrderStatus)) {
    return raw as OrderStatus;
  }
  return "draft";
}

function extractInitialTheme(
  rawTheme: unknown,
  fallbackTheme: GiftThemeConfig = DEFAULT_THEME,
): GiftThemeConfig {
  const parsed = themeConfigSchema.safeParse(rawTheme);
  return parsed.success ? parsed.data : fallbackTheme;
}

function extractInitialContent(
  rawContent: Record<string, unknown> | null | undefined,
  template: RegisteredTemplate,
): AnyGiftContent {
  if (
    rawContent &&
    typeof rawContent === "object" &&
    "scenes" in rawContent &&
    typeof rawContent.scenes === "object" &&
    rawContent.scenes !== null
  ) {
    return rawContent as unknown as AnyGiftContent;
  }
  return template.createEmptyContent();
}

function extractInitialPhotos(
  order: GetOrderResult,
): Array<{ assetId: string; caption: string }> {
  const activeAssetIds = new Set(
    (Array.isArray(order.photos) ? order.photos : [])
      .map((item) => item?.assetId?.trim() ?? "")
      .filter((id) => id.length > 0),
  );

  const rawContentPhotos = Array.isArray(order.content?.photos)
    ? order.content.photos
    : [];
  const result: Array<{ assetId: string; caption: string }> = [];
  const seen = new Set<string>();

  for (const item of rawContentPhotos) {
    if (
      item &&
      typeof item === "object" &&
      "assetId" in item &&
      typeof (item as { assetId?: unknown }).assetId === "string"
    ) {
      const assetId = (item as { assetId: string }).assetId.trim();
      if (assetId && activeAssetIds.has(assetId) && !seen.has(assetId)) {
        const caption =
          typeof (item as { caption?: unknown }).caption === "string"
            ? (item as { caption: string }).caption
            : "";
        result.push({ assetId, caption });
        seen.add(assetId);
      }
    }
  }

  for (const assetId of activeAssetIds) {
    if (!seen.has(assetId)) {
      result.push({ assetId, caption: "" });
      seen.add(assetId);
    }
  }

  return result;
}

/**
 * Memuat konfigurasi publik dan memulihkan draf tersimpan tanpa membuat order baru secara otomatis.
 */
export async function bootstrapOrderWizardInitial(input: {
  template: RegisteredTemplate;
  api: Pick<GiftApi, "getPublicConfig" | "getOrder">;
  storage: OrderDraftStorage;
}): Promise<BootstrapInitialOutcome> {
  const storedDraft = input.storage.readActiveDraft(input.template.id);

  if (!storedDraft) {
    try {
      const configRes = await input.api.getPublicConfig();
      return {
        status: "awaiting_start",
        config: configRes.ok ? configRes.data : null,
        configWarning: configRes.ok ? null : CONFIG_WARNING_MESSAGE,
        notice: null,
      };
    } catch {
      return {
        status: "awaiting_start",
        config: null,
        configWarning: CONFIG_WARNING_MESSAGE,
        notice: null,
      };
    }
  }

  let configRes: Awaited<ReturnType<typeof input.api.getPublicConfig>>;
  let orderRes: Awaited<ReturnType<typeof input.api.getOrder>>;
  try {
    [configRes, orderRes] = await Promise.all([
      input.api.getPublicConfig(),
      input.api.getOrder({
        orderCode: storedDraft.orderCode,
        token: storedDraft.manageToken,
      }),
    ]);
  } catch {
    return {
      status: "error",
      message:
        "Gagal menghubungi layanan. Periksa koneksi internet lalu coba lagi.",
      canAbandonStoredDraft: Boolean(storedDraft),
      config: null,
      configWarning: CONFIG_WARNING_MESSAGE,
    };
  }

  const config = configRes.ok ? configRes.data : null;
  const configWarning = configRes.ok ? null : CONFIG_WARNING_MESSAGE;

  if (
    orderRes.ok &&
    orderRes.data.canEdit &&
    orderRes.data.templateId === input.template.id
  ) {
    const order = orderRes.data;
    return {
      status: "ready",
      config,
      configWarning,
      session: {
        orderCode: order.orderCode,
        manageToken: storedDraft.manageToken,
        orderStatus: normalizeOrderStatus(order.status),
        draftExpiresAt: order.draftExpiresAt,
        priceIdr:
          order.priceIdr > 0 ? order.priceIdr : (config?.priceIdr ?? 0),
        initialContent: extractInitialContent(order.content, input.template),
        initialTheme: extractInitialTheme(
          order.theme,
          input.template.defaultTheme ?? DEFAULT_THEME,
        ),
        initialBuyerName: order.buyerName ?? "",
        initialBuyerWhatsapp: order.buyerWhatsapp ?? "",
        initialCustomSlug: order.customSlug ?? "",
        initialHasPassword: Boolean(order.hasPassword),
        initialPasswordHint: order.passwordHint ?? "",
        initialPhotos: extractInitialPhotos(order),
        initialPhotoUrls: order.photoUrls ?? {},
        isResumedDraft: true,
      },
    };
  }

  if (!orderRes.ok && !TERMINAL_DRAFT_ERROR_CODES.has(orderRes.error.code)) {
    return {
      status: "error",
      message: orderRes.error.message,
      canAbandonStoredDraft: true,
      config,
      configWarning,
    };
  }

  input.storage.clearActiveDraft(input.template.id, storedDraft.orderCode);
  return {
    status: "awaiting_start",
    config,
    configWarning,
    notice: EXPIRED_DRAFT_NOTICE,
  };
}

/**
 * Memulai sesi order draf baru setelah validasi honeypot dan verifikasi Turnstile.
 */
export async function startNewOrderSession(input: {
  template: RegisteredTemplate;
  config: PublicConfigData | null;
  api: Pick<GiftApi, "createOrder">;
  storage: OrderDraftStorage;
  turnstileEnabled: boolean;
  turnstileToken?: string;
  honeypot?: string;
  previousOrderCode?: string;
}): Promise<StartOrderOutcome> {
  if ((input.honeypot ?? "").length > 0) {
    return {
      ok: false,
      message:
        "Permintaan tidak dapat diproses. Muat ulang halaman lalu coba lagi.",
    };
  }

  const trimmedToken = (input.turnstileToken ?? "").trim();
  const turnstileCheck = canSubmitWithTurnstile({
    enabled: input.turnstileEnabled,
    token: trimmedToken,
  });
  if (!turnstileCheck.allowed) {
    return {
      ok: false,
      message: turnstileCheck.errorMessage,
    };
  }

  const created = await input.api.createOrder({
    templateId: input.template.id,
    ...(trimmedToken ? { turnstileToken: trimmedToken } : {}),
    honeypot: "",
  });

  if (!created.ok) {
    return {
      ok: false,
      message: created.error.message,
    };
  }

  input.storage.writeActiveDraft(input.template.id, {
    orderCode: created.data.orderCode,
    manageToken: created.data.manageToken,
  });

  const prevCode = input.previousOrderCode?.trim() ?? "";
  if (prevCode.length > 0 && prevCode !== created.data.orderCode) {
    input.storage.clearDraftCache(prevCode);
  }

  return {
    ok: true,
    session: {
      orderCode: created.data.orderCode,
      manageToken: created.data.manageToken,
      orderStatus: "draft",
      draftExpiresAt: created.data.draftExpiresAt,
      priceIdr:
        created.data.priceIdr > 0
          ? created.data.priceIdr
          : (input.config?.priceIdr ?? 0),
      initialContent: input.template.createEmptyContent(),
      initialTheme: input.template.defaultTheme ?? DEFAULT_THEME,
      initialBuyerName: "",
      initialBuyerWhatsapp: "",
      initialCustomSlug: "",
      initialHasPassword: false,
      initialPasswordHint: "",
      initialPhotos: [],
      initialPhotoUrls: {},
      isResumedDraft: false,
    },
  };
}
