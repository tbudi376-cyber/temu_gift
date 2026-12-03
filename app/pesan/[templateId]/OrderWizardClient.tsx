"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { DynamicForm } from "@/components/order/DynamicForm";
import { giftApi } from "@/lib/api";
import type {
  ApiErrorCode,
  GetOrderResult,
  OrderStatus,
  PublicConfigData,
  PublicMusicTrack,
} from "@/lib/api/types";
import { formatRupiah, themeConfigSchema } from "@/lib/order-schema";
import type { GiftThemeConfig } from "@/lib/themes";
import {
  getTemplate,
  type AnyGiftContent,
  type RegisteredTemplate,
} from "@/templates";
import type { AllTemplateId } from "@/templates/types";

export interface OrderWizardClientProps {
  templateId: AllTemplateId;
}

interface StoredActiveDraft {
  orderCode: string;
  manageToken: string;
}

interface OrderSuccessOncePayload {
  orderCode: string;
  manageToken: string;
  buyerWhatsapp: string;
  priceIdr: number;
  draftExpiresAt: string;
  templateId: string;
}

interface ActiveOrderSession {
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

type WizardPhase =
  | { status: "loading"; message: string }
  | {
      status: "error";
      message: string;
      canAbandonStoredDraft: boolean;
    }
  | {
      status: "ready";
      session: ActiveOrderSession;
      config: PublicConfigData | null;
      configWarning: string | null;
    };

interface BootstrapResult {
  ok: true;
  session: ActiveOrderSession;
  config: PublicConfigData | null;
  configWarning: string | null;
}

interface BootstrapError {
  ok: false;
  message: string;
  canAbandonStoredDraft: boolean;
}

type BootstrapOutcome = BootstrapResult | BootstrapError;

const DEFAULT_THEME: GiftThemeConfig = {
  presetId: "rose",
  motion: "calm",
};

const ORDER_SUCCESS_SESSION_KEY = "twg_order_success_once";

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

// Deduplikasi inisialisasi order per template agar React StrictMode tidak membuat 2 draf sekaligus.
const inflightBootstrapMap = new Map<string, Promise<BootstrapOutcome>>();

function getActiveDraftStorageKey(templateId: string): string {
  return `twg_active_draft_${templateId}`;
}

function getDraftCacheKey(orderCode: string): string {
  return `twg_draft_cache_${orderCode}`;
}

function readStoredActiveDraft(templateId: string): StoredActiveDraft | null {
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
}

function writeStoredActiveDraft(
  templateId: string,
  draft: StoredActiveDraft,
): void {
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
}

function clearStoredDraft(templateId: string, orderCode?: string): void {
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

function formatExpiryDateId(iso: string): string {
  if (!iso || iso.trim().length === 0) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return "";
  }
}

async function createFreshOrderSession(
  template: RegisteredTemplate,
  config: PublicConfigData | null,
): Promise<
  | { ok: true; session: ActiveOrderSession }
  | { ok: false; message: string }
> {
  const created = await giftApi.createOrder({
    templateId: template.id,
    honeypot: "",
  });

  if (!created.ok) {
    return {
      ok: false,
      message: created.error.message,
    };
  }

  writeStoredActiveDraft(template.id, {
    orderCode: created.data.orderCode,
    manageToken: created.data.manageToken,
  });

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
          : (config?.priceIdr ?? 0),
      initialContent: template.createEmptyContent(),
      initialTheme: template.defaultTheme ?? DEFAULT_THEME,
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

async function runBootstrapOrderWizard(
  template: RegisteredTemplate,
  options: { forceNewDraft: boolean },
): Promise<BootstrapOutcome> {
  const configPromise = giftApi.getPublicConfig();

  const existingDraft = readStoredActiveDraft(template.id);
  const storedDraft = options.forceNewDraft ? null : existingDraft;
  const previousOrderCode = options.forceNewDraft
    ? existingDraft?.orderCode
    : undefined;

  if (storedDraft) {
    const [configRes, orderRes] = await Promise.all([
      configPromise,
      giftApi.getOrder({
        orderCode: storedDraft.orderCode,
        token: storedDraft.manageToken,
      }),
    ]);

    const config = configRes.ok ? configRes.data : null;
    const configWarning = configRes.ok
      ? null
      : "Daftar musik belum sempat dimuat. Anda tetap dapat mengisi formulir atau memilih tautan Spotify/YouTube.";

    if (
      orderRes.ok &&
      orderRes.data.canEdit &&
      orderRes.data.templateId === template.id
    ) {
      const order = orderRes.data;
      return {
        ok: true,
        config,
        configWarning,
        session: {
          orderCode: order.orderCode,
          manageToken: storedDraft.manageToken,
          orderStatus: normalizeOrderStatus(order.status),
          draftExpiresAt: order.draftExpiresAt,
          priceIdr:
            order.priceIdr > 0 ? order.priceIdr : (config?.priceIdr ?? 0),
          initialContent: extractInitialContent(order.content, template),
          initialTheme: extractInitialTheme(
            order.theme,
            template.defaultTheme ?? DEFAULT_THEME,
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
        ok: false,
        message: orderRes.error.message,
        canAbandonStoredDraft: true,
      };
    }

    // Draf lama sudah tidak dapat diedit atau sudah tidak ditemukan: bersihkan lalu buat draf baru.
    clearStoredDraft(template.id, storedDraft.orderCode);
    const fresh = await createFreshOrderSession(template, config);
    if (!fresh.ok) {
      return {
        ok: false,
        message: fresh.message,
        canAbandonStoredDraft: false,
      };
    }

    return {
      ok: true,
      config,
      configWarning,
      session: fresh.session,
    };
  }

  const [configRes, created] = await Promise.all([
    configPromise,
    giftApi.createOrder({
      templateId: template.id,
      honeypot: "",
    }),
  ]);

  const config = configRes.ok ? configRes.data : null;
  const configWarning = configRes.ok
    ? null
    : "Daftar musik belum sempat dimuat. Anda tetap dapat mengisi formulir atau memilih tautan Spotify/YouTube.";

  if (!created.ok) {
    return {
      ok: false,
      message: created.error.message,
      canAbandonStoredDraft: Boolean(previousOrderCode),
    };
  }

  writeStoredActiveDraft(template.id, {
    orderCode: created.data.orderCode,
    manageToken: created.data.manageToken,
  });

  if (previousOrderCode && previousOrderCode !== created.data.orderCode) {
    try {
      window.localStorage.removeItem(getDraftCacheKey(previousOrderCode));
    } catch {
      // Abaikan error penyimpanan lokal.
    }
  }

  return {
    ok: true,
    config,
    configWarning,
    session: {
      orderCode: created.data.orderCode,
      manageToken: created.data.manageToken,
      orderStatus: "draft",
      draftExpiresAt: created.data.draftExpiresAt,
      priceIdr:
        created.data.priceIdr > 0
          ? created.data.priceIdr
          : (config?.priceIdr ?? 0),
      initialContent: template.createEmptyContent(),
      initialTheme: template.defaultTheme ?? DEFAULT_THEME,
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

function getOrStartBootstrap(
  template: RegisteredTemplate,
  options: { forceNewDraft: boolean; bypassDedupe?: boolean },
): Promise<BootstrapOutcome> {
  if (!options.bypassDedupe && !options.forceNewDraft) {
    const existing = inflightBootstrapMap.get(template.id);
    if (existing) {
      return existing;
    }
  }

  const promise = runBootstrapOrderWizard(template, {
    forceNewDraft: options.forceNewDraft,
  }).finally(() => {
    window.setTimeout(() => {
      if (inflightBootstrapMap.get(template.id) === promise) {
        inflightBootstrapMap.delete(template.id);
      }
    }, 0);
  });

  inflightBootstrapMap.set(template.id, promise);
  return promise;
}

/**
 * Orkestrasi halaman pemesanan gift: memuat konfigurasi publik,
 * melanjutkan draf tersimpan atau membuat order baru, lalu mengarahkan ke halaman sukses sekali-tampil.
 */
export function OrderWizardClient({ templateId }: OrderWizardClientProps) {
  const router = useRouter();
  const template = getTemplate(templateId);

  const [phase, setPhase] = useState<WizardPhase>({
    status: "loading",
    message: "Menyiapkan formulir dan memeriksa draf tersimpan...",
  });
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const [isResettingDraft, setIsResettingDraft] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadWizardSession = useCallback(
    (options: { forceNewDraft: boolean; bypassDedupe: boolean }) => {
      if (!template) {
        return;
      }

      setPhase({
        status: "loading",
        message: options.forceNewDraft
          ? "Membuat draf order baru..."
          : "Menyiapkan formulir dan memeriksa draf tersimpan...",
      });
      setIsConfirmingReset(false);
      setResetError(null);

      void getOrStartBootstrap(template, options).then((outcome) => {
        if (!isMountedRef.current) {
          return;
        }
        if (outcome.ok) {
          setPhase({
            status: "ready",
            session: outcome.session,
            config: outcome.config,
            configWarning: outcome.configWarning,
          });
        } else {
          setPhase({
            status: "error",
            message: outcome.message,
            canAbandonStoredDraft: outcome.canAbandonStoredDraft,
          });
        }
      });
    },
    [template],
  );

  useEffect(() => {
    if (!template) {
      return;
    }

    let cancelled = false;
    void getOrStartBootstrap(template, { forceNewDraft: false }).then(
      (outcome) => {
        if (cancelled || !isMountedRef.current) {
          return;
        }
        if (outcome.ok) {
          setPhase({
            status: "ready",
            session: outcome.session,
            config: outcome.config,
            configWarning: outcome.configWarning,
          });
        } else {
          setPhase({
            status: "error",
            message: outcome.message,
            canAbandonStoredDraft: outcome.canAbandonStoredDraft,
          });
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [template]);

  const handleStartNewDraft = async () => {
    if (!template || phase.status !== "ready" || isResettingDraft) {
      return;
    }

    const previousOrderCode = phase.session.orderCode;
    setIsResettingDraft(true);
    setResetError(null);

    try {
      const fresh = await createFreshOrderSession(template, phase.config);
      if (!isMountedRef.current) {
        return;
      }

      if (!fresh.ok) {
        setResetError(fresh.message);
        return;
      }

      // Hapus cache lokal draf lama setelah draf baru berhasil dibuat di server.
      try {
        window.localStorage.removeItem(getDraftCacheKey(previousOrderCode));
      } catch {
        // Abaikan error penyimpanan lokal.
      }

      setIsConfirmingReset(false);
      setPhase({
        status: "ready",
        session: fresh.session,
        config: phase.config,
        configWarning: phase.configWarning,
      });
    } finally {
      if (isMountedRef.current) {
        setIsResettingDraft(false);
      }
    }
  };

  const handleOrderMutated = useCallback(
    (updated: { status?: OrderStatus }) => {
      if (!updated.status) {
        return;
      }
      setPhase((prev) => {
        if (prev.status !== "ready") {
          return prev;
        }
        return {
          ...prev,
          session: {
            ...prev.session,
            orderStatus: updated.status ?? prev.session.orderStatus,
          },
        };
      });
    },
    [],
  );

  const handleSubmitSuccess = useCallback(
    (result: {
      orderCode: string;
      manageToken: string;
      buyerWhatsapp: string;
      priceIdr: number;
      draftExpiresAt: string;
      status: OrderStatus;
    }) => {
      if (!template) {
        return;
      }

      inflightBootstrapMap.delete(template.id);
      clearStoredDraft(template.id, result.orderCode);

      const successPayload: OrderSuccessOncePayload = {
        orderCode: result.orderCode,
        manageToken: result.manageToken,
        buyerWhatsapp: result.buyerWhatsapp,
        priceIdr: result.priceIdr,
        draftExpiresAt: result.draftExpiresAt,
        templateId: template.id,
      };

      try {
        window.sessionStorage.setItem(
          ORDER_SUCCESS_SESSION_KEY,
          JSON.stringify(successPayload),
        );
      } catch {
        // Abaikan pembatasan sessionStorage; jangan taruh manageToken di URL.
      }

      router.push("/pesan/sukses");
    },
    [router, template],
  );

  if (!template) {
    return (
      <ThemeProvider theme={DEFAULT_THEME}>
        <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h1 className="font-serif text-2xl font-semibold text-[var(--text)]">
              Template tidak ditemukan
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
              Template yang Anda pilih belum tersedia untuk pemesanan.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </main>
      </ThemeProvider>
    );
  }

  const effectivePriceIdr =
    phase.status === "ready"
      ? phase.session.priceIdr > 0
        ? phase.session.priceIdr
        : (phase.config?.priceIdr ?? 0)
      : null;
  const draftDays =
    phase.status === "ready" ? (phase.config?.draftDays ?? null) : null;
  const musicTracks: PublicMusicTrack[] =
    phase.status === "ready" ? (phase.config?.musicTracks ?? []) : [];
  const termsVersion =
    phase.status === "ready" ? phase.config?.termsVersion : undefined;

  return (
    <ThemeProvider theme={template.defaultTheme ?? DEFAULT_THEME}>
      <div className="mx-auto w-full max-w-2xl px-4 py-6 pb-16 sm:px-6 sm:py-10">
        <header className="mb-4 space-y-3 sm:mb-6 sm:space-y-4">
          <nav
            aria-label="Navigasi pemesanan"
            className="flex flex-wrap items-center justify-between gap-2 text-sm"
          >
            <Link
              href={`/demo/${template.id}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lihat Demo Template</span>
            </Link>

            <Link
              href="/lacak"
              className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Lacak Order
            </Link>
          </nav>

          <div className="space-y-2">
            <p className="text-sm font-medium text-[var(--primary)]">
              Temu Waktu Gift
            </p>
            <h1 className="font-serif text-2xl font-semibold leading-tight text-[var(--text)] sm:text-3xl">
              Pesan {template.name}
            </h1>
            <p className="text-base leading-relaxed text-[var(--muted)]">
              {template.description}
            </p>
          </div>

          {effectivePriceIdr !== null ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[var(--border)] py-3 text-sm text-[var(--muted)]">
              <span>
                Paket sekali bayar:{" "}
                <strong className="font-semibold text-[var(--text)]">
                  {formatRupiah(effectivePriceIdr)}
                </strong>
              </span>
              {draftDays ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Draf tersimpan selama {draftDays} hari</span>
                </span>
              ) : null}
            </div>
          ) : null}
        </header>

        <main aria-label="Formulir pemesanan gift">
          {phase.status === "loading" ? (
            <section
              aria-live="polite"
              aria-busy="true"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center"
            >
              <LoaderCircle
                className="mx-auto h-7 w-7 text-[var(--primary)] motion-safe:animate-spin"
                aria-hidden="true"
              />
              <h2 className="mt-4 font-serif text-xl font-semibold text-[var(--text)]">
                Menyiapkan formulir pesanan
              </h2>
              <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-[var(--muted)]">
                {phase.message} Proses ini biasanya memerlukan beberapa detik.
              </p>
            </section>
          ) : phase.status === "error" ? (
            <section
              role="alert"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-2">
                  <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                    Formulir belum dapat dibuka
                  </h2>
                  <p className="text-base leading-relaxed text-[var(--muted)]">
                    {phase.message}
                  </p>
                  <p className="text-sm text-[var(--muted)]">
                    Periksa koneksi internet Anda lalu coba muat ulang.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    loadWizardSession({
                      forceNewDraft: false,
                      bypassDedupe: true,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>

                {phase.canAbandonStoredDraft ? (
                  <button
                    type="button"
                    onClick={() =>
                      loadWizardSession({
                        forceNewDraft: true,
                        bypassDedupe: true,
                      })
                    }
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Mulai Draf Baru</span>
                  </button>
                ) : null}
              </div>
            </section>
          ) : (
            <div className="space-y-5">
              {phase.session.isResumedDraft ? (
                <section
                  aria-label="Informasi draf tersimpan"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-0.5 text-sm">
                      <p className="font-medium text-[var(--text)]">
                        {phase.session.orderStatus === "awaiting_payment"
                          ? `Melanjutkan order menunggu pembayaran (${phase.session.orderCode})`
                          : `Melanjutkan draf tersimpan (${phase.session.orderCode})`}
                      </p>
                      <p className="text-[var(--muted)]">
                        {phase.session.draftExpiresAt &&
                        formatExpiryDateId(phase.session.draftExpiresAt)
                          ? `Tersimpan hingga ${formatExpiryDateId(phase.session.draftExpiresAt)}.`
                          : "Isian terakhir Anda dimuat otomatis di perangkat ini."}
                      </p>
                    </div>

                    {!isConfirmingReset ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {phase.session.orderStatus === "awaiting_payment" ? (
                          <a
                            href={`/kelola/${encodeURIComponent(phase.session.orderCode)}?t=${encodeURIComponent(phase.session.manageToken)}`}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                          >
                            <span>Lanjut ke Pembayaran</span>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => {
                            setIsConfirmingReset(true);
                            setResetError(null);
                          }}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        >
                          <RotateCcw
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Mulai Draf Baru</span>
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {isConfirmingReset ? (
                    <div className="mt-3 border-t border-[var(--border)] pt-3">
                      <p className="text-sm text-[var(--text)]">
                        Mulai formulir baru dari awal? Draf{" "}
                        <strong>{phase.session.orderCode}</strong> tidak akan
                        dibuka otomatis lagi di perangkat ini.
                      </p>
                      {resetError ? (
                        <p
                          role="alert"
                          className="mt-2 text-sm font-medium text-[var(--primary)]"
                        >
                          Gagal membuat draf baru: {resetError}
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isResettingDraft}
                          onClick={() => {
                            void handleStartNewDraft();
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isResettingDraft ? (
                            <LoaderCircle
                              className="h-4 w-4 shrink-0 motion-safe:animate-spin"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>
                            {isResettingDraft
                              ? "Membuat draf baru..."
                              : "Ya, Buat Draf Baru"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isResettingDraft}
                          onClick={() => {
                            setIsConfirmingReset(false);
                            setResetError(null);
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {phase.configWarning ? (
                <div
                  role="status"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)]"
                >
                  {phase.configWarning}
                </div>
              ) : null}

              <DynamicForm
                key={phase.session.orderCode}
                template={template}
                mode="buyer"
                orderCode={phase.session.orderCode}
                manageToken={phase.session.manageToken}
                initialContent={phase.session.initialContent}
                initialTheme={phase.session.initialTheme}
                initialBuyerName={phase.session.initialBuyerName}
                initialBuyerWhatsapp={phase.session.initialBuyerWhatsapp}
                initialCustomSlug={phase.session.initialCustomSlug}
                initialHasPassword={phase.session.initialHasPassword}
                initialPasswordHint={phase.session.initialPasswordHint}
                initialPhotos={phase.session.initialPhotos}
                initialPhotoUrls={phase.session.initialPhotoUrls}
                musicTracks={musicTracks}
                priceIdr={effectivePriceIdr ?? phase.session.priceIdr}
                orderStatus={phase.session.orderStatus}
                termsVersion={termsVersion}
                onOrderMutated={handleOrderMutated}
                onSubmitSuccess={handleSubmitSuccess}
              />
            </div>
          )}
        </main>
      </div>
    </ThemeProvider>
  );
}
