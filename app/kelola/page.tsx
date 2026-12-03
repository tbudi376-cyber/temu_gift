"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FileEdit,
  KeyRound,
  Link2Off,
  LoaderCircle,
  MessageCircle,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { DynamicForm } from "@/components/order/DynamicForm";
import {
  giftApi,
  type ApiErrorCode,
  type GetOrderResult,
  type OrderStatus,
  type PublicConfigData,
} from "@/lib/api";
import { compressImageForUpload } from "@/lib/image";
import {
  buildAdminConfirmWhatsappUrl,
  formatRupiah,
  themeConfigSchema,
} from "@/lib/order-schema";
import type { GiftThemeConfig } from "@/lib/themes";
import {
  getTemplate,
  type AnyGiftContent,
  type RegisteredTemplate,
} from "@/templates";

type ManageTab = "payment" | "edit";

type KelolaPageState =
  | { status: "loading" }
  | { status: "error"; requestKey: string; code: ApiErrorCode; message: string }
  | {
      status: "ready";
      requestKey: string;
      order: GetOrderResult;
      config: PublicConfigData | null;
      configWarning: string | null;
    };

type ProofUploadState =
  | { kind: "idle" }
  | { kind: "compressing"; filename: string }
  | { kind: "uploading"; filename: string }
  | { kind: "error"; filename: string; message: string };

const DEFAULT_THEME: GiftThemeConfig = {
  presetId: "rose",
  motion: "calm",
};

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "draft",
  "awaiting_payment",
  "in_review",
  "active",
  "expired",
  "rejected",
  "deleted",
]);

const STATUS_LABELS: Record<OrderStatus, string> = {
  draft: "Draf",
  awaiting_payment: "Menunggu Pembayaran",
  in_review: "Sedang Ditinjau Admin",
  active: "Aktif",
  rejected: "Perlu Perbaikan",
  expired: "Kedaluwarsa",
  deleted: "Dihapus",
};

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => {
    window.removeEventListener("popstate", callback);
  };
}

function extractOrderCodeFromManagePath(pathname: string): string {
  const withoutTrailing = pathname.replace(/\/+$/, "");
  if (withoutTrailing === "/kelola" || !withoutTrailing.startsWith("/kelola/")) {
    return "";
  }
  const rest = withoutTrailing.slice("/kelola/".length);
  const firstSegment = rest.split("/")[0] ?? "";
  try {
    return decodeURIComponent(firstSegment).trim().toUpperCase();
  } catch {
    return firstSegment.trim().toUpperCase();
  }
}

function extractAuthFromSearch(search: string): {
  token: string;
  adminSig: string;
} {
  if (!search) {
    return { token: "", adminSig: "" };
  }
  try {
    const params = new URLSearchParams(search);
    return {
      token: (params.get("t") ?? "").trim(),
      adminSig: (params.get("a") ?? "").trim(),
    };
  } catch {
    return { token: "", adminSig: "" };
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

function formatDateTimeId(iso: string): string {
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
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return iso;
  }
}

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case "active":
    case "awaiting_payment":
    case "rejected":
      return "bg-[var(--primary)] text-[var(--on-primary)]";
    case "in_review":
      return "border border-[var(--primary)] bg-[var(--bg)] text-[var(--primary)]";
    case "draft":
    case "expired":
    case "deleted":
    default:
      return "border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]";
  }
}

function KelolaLoadingScreen() {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col items-center justify-center px-4 py-10 text-center sm:px-6">
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-10"
      >
        <LoaderCircle
          className="mx-auto h-7 w-7 text-[var(--primary)] motion-safe:animate-spin"
          aria-hidden="true"
        />
        <h1 className="mt-4 font-serif text-2xl font-semibold text-[var(--text)]">
          Memuat Tautan Kelola...
        </h1>
        <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
          Mengambil status dan isi order Anda. Mohon tunggu sebentar.
        </p>
      </div>
    </main>
  );
}

interface IncompleteManageLinkViewProps {
  initialOrderCode: string;
  initialToken: string;
  onOpenManualLink: (orderCode: string, token: string) => void;
}

function IncompleteManageLinkView({
  initialOrderCode,
  initialToken,
  onOpenManualLink,
}: IncompleteManageLinkViewProps) {
  const codeInputId = useId();
  const tokenInputId = useId();
  const formErrorId = useId();
  const [manualCode, setManualCode] = useState(initialOrderCode);
  const [manualToken, setManualToken] = useState(initialToken);
  const [showToken, setShowToken] = useState(false);
  const [formError, setFormError] = useState<{
    field: "code" | "token";
    message: string;
  } | null>(null);

  const missingDetail =
    initialOrderCode && !initialToken
      ? `Kode Order ${initialOrderCode} terbaca, tetapi token rahasia (?t=...) belum disertakan pada tautan ini.`
      : !initialOrderCode && initialToken
        ? "Token rahasia terbaca, tetapi Kode Order pada alamat tautan belum ditemukan."
        : "Tautan Kelola memerlukan Kode Order (TW-XXXXXXXX) beserta token rahasia yang Anda terima saat membuat order.";

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanCode = manualCode.trim().toUpperCase();
    const cleanToken = manualToken.trim();

    if (!cleanCode) {
      setFormError({
        field: "code",
        message: "Masukkan Kode Order terlebih dahulu (contoh: TW-ABCD2345).",
      });
      return;
    }
    if (!cleanToken) {
      setFormError({
        field: "token",
        message: "Masukkan token rahasia dari Tautan Kelola Anda.",
      });
      return;
    }

    setFormError(null);
    onOpenManualLink(cleanCode, cleanToken);
  };

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
        >
          <KeyRound className="h-5 w-5" />
        </div>

        <h1 className="mt-4 font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl">
          Tautan Kelola belum lengkap
        </h1>

        <p className="mt-3 text-base leading-relaxed text-[var(--muted)]">
          {missingDetail} Silakan buka tautan lengkap yang Anda simpan di
          WhatsApp, atau masukkan Kode Order dan token rahasia secara manual di
          bawah ini.
        </p>

        <form
          onSubmit={handleManualSubmit}
          noValidate
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor={codeInputId}
              className="block text-sm font-medium text-[var(--text)]"
            >
              Kode Order
            </label>
            <input
              id={codeInputId}
              type="text"
              value={manualCode}
              onChange={(event) => {
                setManualCode(event.target.value);
                if (formError?.field === "code") {
                  setFormError(null);
                }
              }}
              placeholder="TW-ABCD2345"
              autoCapitalize="characters"
              autoComplete="off"
              aria-invalid={formError?.field === "code"}
              aria-describedby={
                formError?.field === "code" ? formErrorId : undefined
              }
              className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 font-mono text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            />
          </div>

          <div>
            <label
              htmlFor={tokenInputId}
              className="block text-sm font-medium text-[var(--text)]"
            >
              Token Rahasia
            </label>
            <div className="relative mt-1.5">
              <input
                id={tokenInputId}
                type={showToken ? "text" : "password"}
                value={manualToken}
                onChange={(event) => {
                  setManualToken(event.target.value);
                  if (formError?.field === "token") {
                    setFormError(null);
                  }
                }}
                placeholder="Tempel token dari Tautan Kelola"
                autoComplete="off"
                aria-invalid={formError?.field === "token"}
                aria-describedby={
                  formError?.field === "token" ? formErrorId : undefined
                }
                className="min-h-[48px] w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] py-2.5 pr-12 pl-4 font-mono text-base text-[var(--text)] placeholder:font-sans placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-pressed={showToken}
                aria-label={
                  showToken
                    ? "Sembunyikan token rahasia"
                    : "Tampilkan token rahasia"
                }
                className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {formError ? (
            <p
              id={formErrorId}
              role="alert"
              className="text-sm font-medium text-[var(--primary)]"
            >
              {formError.message}
            </p>
          ) : null}

          <button
            type="submit"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            <span>Buka Tautan Kelola</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </form>

        <div className="mt-6 flex flex-col gap-3 border-t border-[var(--border)] pt-5 sm:flex-row">
          {initialOrderCode ? (
            <a
              href={`/lacak/${encodeURIComponent(initialOrderCode)}`}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lacak Status Order</span>
            </a>
          ) : (
            <Link
              href="/lacak"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lacak Status Order</span>
            </Link>
          )}

          <Link
            href="/pesan/birthday-story"
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Buat Order Baru
          </Link>
        </div>

        <div className="mt-4 text-center">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </section>
    </main>
  );
}

interface KelolaErrorScreenProps {
  icon: "not_found" | "forbidden" | "expired" | "error";
  title: string;
  description: string;
  orderCode: string;
  onRetry?: () => void;
  showCreateOrderLink?: boolean;
}

function KelolaErrorScreen({
  icon,
  title,
  description,
  orderCode,
  onRetry,
  showCreateOrderLink = false,
}: KelolaErrorScreenProps) {
  const IconComponent =
    icon === "expired"
      ? Clock
      : icon === "forbidden"
        ? KeyRound
        : icon === "not_found"
          ? Link2Off
          : AlertCircle;

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-4 py-10 text-center sm:px-6">
      <section className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
        >
          <IconComponent className="h-5 w-5" />
        </div>

        <h1 className="font-serif text-2xl font-semibold leading-snug text-[var(--text)]">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--muted)]">
          {description}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          ) : null}

          {showCreateOrderLink ? (
            <Link
              href="/pesan/birthday-story"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Buat Order Baru
            </Link>
          ) : null}

          {orderCode ? (
            <a
              href={`/lacak/${encodeURIComponent(orderCode)}`}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lacak Status Order</span>
            </a>
          ) : (
            <Link
              href="/lacak"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lacak Status Order</span>
            </Link>
          )}

          <Link
            href="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center text-sm font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function KelolaPage() {
  const pathname = useSyncExternalStore(
    subscribeLocation,
    () => window.location.pathname,
    () => "",
  );
  const search = useSyncExternalStore(
    subscribeLocation,
    () => window.location.search,
    () => "",
  );

  const isHydrated = pathname !== "";
  const orderCode = isHydrated
    ? extractOrderCodeFromManagePath(pathname)
    : "";
  const { token, adminSig } = isHydrated
    ? extractAuthFromSearch(search)
    : { token: "", adminSig: "" };
  const isAdminMode = Boolean(adminSig);
  const credentialKey = adminSig
    ? `a:${adminSig}`
    : token
      ? `t:${token}`
      : "";
  const currentRequestKey =
    orderCode && credentialKey ? `${orderCode}:${credentialKey}` : "";

  const proofInputId = useId();
  const paymentTabRef = useRef<HTMLButtonElement | null>(null);
  const editTabRef = useRef<HTMLButtonElement | null>(null);
  const isMountedRef = useRef(true);
  const refreshEpochRef = useRef(0);

  const [retryNonce, setRetryNonce] = useState(0);
  const [pageState, setPageState] = useState<KelolaPageState>({
    status: "loading",
  });
  const [activeTabOverride, setActiveTabOverride] = useState<ManageTab | null>(
    null,
  );
  const [failedQrisUrl, setFailedQrisUrl] = useState<string | null>(null);
  const [lastProofFile, setLastProofFile] = useState<File | null>(null);
  const [proofUploadState, setProofUploadState] = useState<ProofUploadState>({
    kind: "idle",
  });
  const [paymentBanner, setPaymentBanner] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    refreshEpochRef.current += 1;

    if (!orderCode || !credentialKey) {
      return;
    }

    const requestKey = `${orderCode}:${credentialKey}`;
    let cancelled = false;

    async function loadOrderAndConfig() {
      const [orderRes, configRes] = await Promise.all([
        giftApi.getOrder({
          orderCode,
          ...(adminSig ? { adminSig } : { token }),
        }),
        giftApi.getPublicConfig(),
      ]);

      if (cancelled) {
        return;
      }

      if (!orderRes.ok) {
        setPageState({
          status: "error",
          requestKey,
          code: orderRes.error.code,
          message: orderRes.error.message,
        });
        return;
      }

      setPageState({
        status: "ready",
        requestKey,
        order: orderRes.data,
        config: configRes.ok ? configRes.data : null,
        configWarning: configRes.ok
          ? null
          : "Sebagian informasi pembayaran gagal dimuat. Muat ulang halaman bila rincian QRIS atau instruksi belum tampil.",
      });
    }

    void loadOrderAndConfig();

    return () => {
      cancelled = true;
      refreshEpochRef.current += 1;
    };
  }, [orderCode, credentialKey, adminSig, token, retryNonce]);

  const handleRetryLoad = () => {
    refreshEpochRef.current += 1;
    setFailedQrisUrl(null);
    setPageState({ status: "loading" });
    setRetryNonce((prev) => prev + 1);
  };

  const refreshOrderInBackground = useCallback(async () => {
    if (!orderCode || !credentialKey) {
      return;
    }
    const epoch = refreshEpochRef.current;
    const requestKey = `${orderCode}:${credentialKey}`;
    const orderRes = await giftApi.getOrder({
      orderCode,
      ...(adminSig ? { adminSig } : { token }),
    });
    if (
      !isMountedRef.current ||
      epoch !== refreshEpochRef.current ||
      !orderRes.ok
    ) {
      return;
    }
    setPageState((prev) => {
      if (prev.status !== "ready" || prev.requestKey !== requestKey) {
        return prev;
      }
      return {
        ...prev,
        order: orderRes.data,
      };
    });
  }, [orderCode, credentialKey, adminSig, token]);

  const processPaymentProofFile = useCallback(
    async (file: File) => {
      if (!orderCode || !token || isAdminMode) {
        return;
      }

      const epoch = refreshEpochRef.current;
      const requestKey = `${orderCode}:${credentialKey}`;
      const displayFilename = file.name.trim() || "bukti-bayar.jpg";
      setLastProofFile(file);
      setPaymentBanner(null);
      setProofUploadState({ kind: "compressing", filename: displayFilename });

      let compressed;
      try {
        compressed = await compressImageForUpload(file, "payment_proof");
      } catch (err) {
        if (!isMountedRef.current || epoch !== refreshEpochRef.current) {
          return;
        }
        setProofUploadState({
          kind: "error",
          filename: displayFilename,
          message:
            err instanceof Error
              ? err.message
              : "Gagal memproses gambar bukti pembayaran.",
        });
        return;
      }

      if (!isMountedRef.current || epoch !== refreshEpochRef.current) {
        return;
      }

      setProofUploadState({
        kind: "uploading",
        filename: compressed.filename,
      });

      const uploadRes = await giftApi.uploadPaymentProof({
        orderCode,
        token,
        filename: compressed.filename,
        mime: compressed.mime,
        dataBase64: compressed.dataBase64,
      });

      if (!isMountedRef.current || epoch !== refreshEpochRef.current) {
        return;
      }

      if (!uploadRes.ok) {
        setProofUploadState({
          kind: "error",
          filename: compressed.filename,
          message: uploadRes.error.message,
        });
        return;
      }

      refreshEpochRef.current += 1;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.removeItem(`twg_draft_cache_${orderCode}`);
        } catch {
          // Abaikan kegagalan akses localStorage.
        }
      }
      setLastProofFile(null);
      setProofUploadState({ kind: "idle" });
      setPageState((prev) => {
        if (prev.status !== "ready" || prev.requestKey !== requestKey) {
          return prev;
        }
        return {
          ...prev,
          order: {
            ...prev.order,
            status: uploadRes.data.status,
            canEdit: false,
            hasPaymentProof: true,
            paidAt: uploadRes.data.paidAt,
            updatedAt: uploadRes.data.paidAt,
          },
        };
      });
      setActiveTabOverride("payment");
      setPaymentBanner(
        "Bukti pembayaran berhasil diunggah. Order Anda sekarang sedang ditinjau Admin.",
      );
    },
    [orderCode, token, isAdminMode, credentialKey],
  );

  const handleProofFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) {
      return;
    }
    if (
      proofUploadState.kind === "compressing" ||
      proofUploadState.kind === "uploading"
    ) {
      return;
    }
    void processPaymentProofFile(selected);
  };

  const handleRetryProofUpload = () => {
    if (!lastProofFile) {
      return;
    }
    void processPaymentProofFile(lastProofFile);
  };

  const handleOrderMutated = useCallback(
    (updated: {
      status?: OrderStatus;
      updatedAt?: string;
      hasPassword?: boolean;
      customSlug?: string;
    }) => {
      setPageState((prev) => {
        if (prev.status !== "ready") {
          return prev;
        }
        return {
          ...prev,
          order: {
            ...prev.order,
            status: updated.status ?? prev.order.status,
            updatedAt: updated.updatedAt ?? prev.order.updatedAt,
            hasPassword: updated.hasPassword ?? prev.order.hasPassword,
            customSlug: updated.customSlug ?? prev.order.customSlug,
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
      setPageState((prev) => {
        if (prev.status !== "ready") {
          return prev;
        }
        return {
          ...prev,
          order: {
            ...prev.order,
            status: result.status,
            buyerWhatsapp: result.buyerWhatsapp || prev.order.buyerWhatsapp,
            priceIdr: result.priceIdr > 0 ? result.priceIdr : prev.order.priceIdr,
            draftExpiresAt: result.draftExpiresAt || prev.order.draftExpiresAt,
            rejectReason: "",
            canEdit: true,
          },
        };
      });
      setActiveTabOverride("payment");
      setPaymentBanner(
        "Isi gift Anda berhasil dikirim. Silakan selesaikan pembayaran dan unggah bukti bayar di bawah ini.",
      );
      window.scrollTo({ top: 0, behavior: "auto" });
      void refreshOrderInBackground();
    },
    [refreshOrderInBackground],
  );

  const handleOpenManualLink = useCallback((nextCode: string, nextToken: string) => {
    refreshEpochRef.current += 1;
    setFailedQrisUrl(null);
    setPageState({ status: "loading" });
    setActiveTabOverride(null);
    setPaymentBanner(null);
    setProofUploadState({ kind: "idle" });
    setLastProofFile(null);
    const targetUrl = `/kelola/${encodeURIComponent(nextCode)}?t=${encodeURIComponent(nextToken)}`;
    window.history.pushState(null, "", targetUrl);
    window.dispatchEvent(new Event("popstate"));
  }, []);

  const readyOrder =
    pageState.status === "ready" && pageState.requestKey === currentRequestKey
      ? pageState.order
      : null;
  const readyTemplate = readyOrder ? getTemplate(readyOrder.templateId) : null;

  const initialContent = useMemo(
    () =>
      readyOrder && readyTemplate
        ? extractInitialContent(readyOrder.content, readyTemplate)
        : null,
    [readyOrder, readyTemplate],
  );
  const initialTheme = useMemo(
    () =>
      readyOrder
        ? extractInitialTheme(
            readyOrder.theme,
            readyTemplate?.defaultTheme ?? DEFAULT_THEME,
          )
        : DEFAULT_THEME,
    [readyOrder, readyTemplate],
  );
  const initialPhotos = useMemo(
    () => (readyOrder ? extractInitialPhotos(readyOrder) : []),
    [readyOrder],
  );

  if (!isHydrated) {
    return (
      <ThemeProvider theme={DEFAULT_THEME}>
        <KelolaLoadingScreen />
      </ThemeProvider>
    );
  }

  if (!orderCode || !credentialKey) {
    return (
      <ThemeProvider theme={DEFAULT_THEME}>
        <IncompleteManageLinkView
          initialOrderCode={orderCode}
          initialToken={token}
          onOpenManualLink={handleOpenManualLink}
        />
      </ThemeProvider>
    );
  }

  if (pageState.status === "loading" || pageState.requestKey !== currentRequestKey) {
    return (
      <ThemeProvider theme={DEFAULT_THEME}>
        <KelolaLoadingScreen />
      </ThemeProvider>
    );
  }

  if (pageState.status === "error") {
    if (pageState.code === "NOT_FOUND") {
      return (
        <ThemeProvider theme={DEFAULT_THEME}>
          <KelolaErrorScreen
            icon="not_found"
            title="Order tidak ditemukan"
            description="Kode Order pada Tautan Kelola ini tidak ditemukan atau sudah dihapus. Pastikan tautan tersalin lengkap tanpa karakter yang terpotong."
            orderCode={orderCode}
            showCreateOrderLink
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "FORBIDDEN") {
      return (
        <ThemeProvider theme={DEFAULT_THEME}>
          <KelolaErrorScreen
            icon="forbidden"
            title={
              isAdminMode
                ? "Tanda tangan Admin tidak valid"
                : "Token Tautan Kelola tidak sesuai"
            }
            description={
              isAdminMode
                ? "Tanda tangan admin (?a=) pada tautan ini tidak cocok atau sudah tidak berlaku. Buat ulang tautan Mode Admin dari menu Admin di Google Sheets."
                : "Token rahasia pada tautan ini tidak cocok dengan Kode Order tersebut. Pastikan Anda membuka Tautan Kelola persis seperti yang tersimpan di WhatsApp Anda."
            }
            orderCode={orderCode}
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "EXPIRED") {
      return (
        <ThemeProvider theme={DEFAULT_THEME}>
          <KelolaErrorScreen
            icon="expired"
            title="Masa berlaku draf telah berakhir"
            description="Draf order ini telah melewati batas waktu penyimpanan sehingga tidak lagi dapat dikelola. Anda dapat membuat order baru kapan saja."
            orderCode={orderCode}
            showCreateOrderLink
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "INVALID_INPUT") {
      return (
        <ThemeProvider theme={DEFAULT_THEME}>
          <KelolaErrorScreen
            icon="not_found"
            title="Format Kode Order tidak valid"
            description={
              pageState.message ||
              "Periksa kembali format Kode Order pada Tautan Kelola Anda."
            }
            orderCode=""
          />
        </ThemeProvider>
      );
    }

    return (
      <ThemeProvider theme={DEFAULT_THEME}>
        <KelolaErrorScreen
          icon="error"
          title="Belum berhasil memuat order"
          description={
            pageState.message ||
            "Koneksi sedang sibuk atau terganggu. Ketuk tombol di bawah untuk mencoba memuat ulang."
          }
          orderCode={orderCode}
          onRetry={handleRetryLoad}
        />
      </ThemeProvider>
    );
  }

  const { order, config, configWarning } = pageState;
  const normalizedStatus = normalizeOrderStatus(order.status);
  const template = getTemplate(order.templateId);
  const effectiveAdminMode = order.accessMode === "admin" || isAdminMode;
  const canEdit = Boolean(order.canEdit) && template !== null;
  const canUploadPaymentProof =
    !effectiveAdminMode && normalizedStatus === "awaiting_payment";

  const defaultTab: ManageTab = effectiveAdminMode
    ? canEdit
      ? "edit"
      : "payment"
    : canEdit && (normalizedStatus === "draft" || normalizedStatus === "rejected")
      ? "edit"
      : "payment";
  const activeTab: ManageTab =
    activeTabOverride === "edit" && !canEdit
      ? "payment"
      : (activeTabOverride ?? defaultTab);

  const effectivePriceIdr =
    order.priceIdr > 0 ? order.priceIdr : (config?.priceIdr ?? 0);
  const qrisUrl = (config?.qrisUrl ?? "").trim();
  const shouldRenderQrisImg = qrisUrl.length > 0 && failedQrisUrl !== qrisUrl;
  const payInstructions = (config?.payInstructions ?? "").trim();
  const adminWaUrl = buildAdminConfirmWhatsappUrl({
    adminWa: config?.adminWa ?? "",
    orderCode: order.orderCode,
    buyerName: order.buyerName,
  });

  const previewHref =
    effectiveAdminMode && adminSig
      ? `/preview/${encodeURIComponent(order.orderCode)}?a=${encodeURIComponent(adminSig)}`
      : `/preview/${encodeURIComponent(order.orderCode)}?t=${encodeURIComponent(token)}`;
  const trackHref = `/lacak/${encodeURIComponent(order.orderCode)}`;
  const giftPublicSlug = order.customSlug.trim() || order.publicId.trim();
  const giftPublicHref =
    normalizedStatus === "active" && giftPublicSlug
      ? `/g/${encodeURIComponent(giftPublicSlug)}`
      : "";
  const formattedDraftExpiry = formatDateTimeId(order.draftExpiresAt);
  const formattedPaidAt = formatDateTimeId(order.paidAt);
  const formattedActiveExpiry = formatDateTimeId(order.expiresAt);
  const isProofBusy =
    proofUploadState.kind === "compressing" ||
    proofUploadState.kind === "uploading";

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!canEdit) {
      return;
    }
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      if (activeTab === "payment") {
        setActiveTabOverride("edit");
        editTabRef.current?.focus();
      } else {
        setActiveTabOverride("payment");
        paymentTabRef.current?.focus();
      }
    }
  };

  return (
    <ThemeProvider theme={DEFAULT_THEME}>
      <div className="mx-auto min-h-[100dvh] w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Header status order */}
        <header className="space-y-4 border-b border-[var(--border)] pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium text-[var(--primary)]">
              {effectiveAdminMode
                ? "Mode Admin · Temu Waktu Gift"
                : "Tautan Kelola · Temu Waktu Gift"}
            </span>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Beranda
            </Link>
          </div>

          {effectiveAdminMode ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--primary)]/40 border-l-4 border-l-[var(--primary)] bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text)]"
            >
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <p className="font-medium">
                Mode Admin — Anda sedang mengelola order ini dengan tanda tangan
                admin
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--muted)]">
                Kode Order
              </p>
              <h1 className="mt-0.5 break-all font-mono text-2xl font-semibold tracking-wide text-[var(--text)] sm:text-3xl">
                {order.orderCode}
              </h1>
            </div>

            <span
              className={[
                "inline-flex min-h-[34px] items-center rounded-full px-3.5 py-1 text-sm font-semibold",
                getStatusBadgeClass(normalizedStatus),
              ].join(" ")}
            >
              {STATUS_LABELS[normalizedStatus]}
            </span>
          </div>

          <dl className="grid grid-cols-1 gap-3 pt-1 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-[var(--muted)]">Template</dt>
              <dd className="mt-0.5 font-medium text-[var(--text)]">
                {template?.name ?? order.templateId}
              </dd>
            </div>

            <div>
              <dt className="text-[var(--muted)]">Nominal Paket</dt>
              <dd className="mt-0.5 font-semibold text-[var(--text)]">
                {effectivePriceIdr > 0
                  ? formatRupiah(effectivePriceIdr)
                  : "Menyesuaikan paket aktif"}
              </dd>
            </div>

            {(normalizedStatus === "draft" ||
              normalizedStatus === "awaiting_payment") &&
            formattedDraftExpiry ? (
              <div>
                <dt className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batas Waktu Draf</span>
                </dt>
                <dd className="mt-0.5 font-medium text-[var(--text)]">
                  {formattedDraftExpiry}
                </dd>
              </div>
            ) : normalizedStatus === "active" && formattedActiveExpiry ? (
              <div>
                <dt className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Masa Aktif Hingga</span>
                </dt>
                <dd className="mt-0.5 font-medium text-[var(--text)]">
                  {formattedActiveExpiry}
                </dd>
              </div>
            ) : formattedPaidAt ? (
              <div>
                <dt className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bukti Bayar Masuk</span>
                </dt>
                <dd className="mt-0.5 font-medium text-[var(--text)]">
                  {formattedPaidAt}
                </dd>
              </div>
            ) : null}
          </dl>

          {normalizedStatus === "rejected" ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--primary)]/40 border-l-4 border-l-[var(--primary)] bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--text)]"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-[var(--text)]">
                    Catatan Perbaikan dari Admin
                  </p>
                  <p className="whitespace-pre-line text-[var(--text)]">
                    {order.rejectReason.trim() ||
                      "Admin meminta Anda memeriksa dan memperbarui sebagian isi gift sebelum pengiriman ulang."}
                  </p>
                  <p className="pt-1 text-xs text-[var(--muted)]">
                    Silakan perbarui isian di tab Edit Isi Gift lalu kirim ulang
                    agar order dapat diproses kembali.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {normalizedStatus === "active" && order.isSuspended ? (
            <div
              role="note"
              className="rounded-xl border border-[var(--primary)]/40 border-l-4 border-l-[var(--primary)] bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--text)]"
            >
              <p className="font-semibold">Gift sedang ditangguhkan sementara</p>
              <p className="mt-1 text-[var(--muted)]">
                Akses penerima ke tautan gift ini sedang dibatasi sementara.
                Silakan hubungi Admin melalui WhatsApp bila memerlukan
                klarifikasi.
              </p>
            </div>
          ) : null}

          {configWarning ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)]"
            >
              <span>{configWarning}</span>
              <button
                type="button"
                onClick={handleRetryLoad}
                className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[var(--primary)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            </div>
          ) : null}
        </header>

        {/* Navigasi dua tab utama */}
        <div className="mt-6">
          <div
            role="tablist"
            aria-label="Navigasi kelola order"
            className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5"
          >
            <button
              ref={paymentTabRef}
              id="tab-payment"
              type="button"
              role="tab"
              aria-selected={activeTab === "payment"}
              aria-controls="panel-payment"
              tabIndex={activeTab === "payment" ? 0 : -1}
              onClick={() => setActiveTabOverride("payment")}
              onKeyDown={handleTabKeyDown}
              className={[
                "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-2.5 py-2.5 text-center text-sm font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:px-3 sm:text-base",
                activeTab === "payment"
                  ? "bg-[var(--primary)] text-[var(--on-primary)]"
                  : "text-[var(--text)] hover:bg-[var(--bg)]",
              ].join(" ")}
            >
              <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {effectiveAdminMode ? "Ringkasan Order" : "Pembayaran & Status"}
              </span>
            </button>

            <button
              ref={editTabRef}
              id="tab-edit"
              type="button"
              role="tab"
              aria-selected={activeTab === "edit"}
              aria-controls="panel-edit"
              disabled={!canEdit}
              tabIndex={activeTab === "edit" ? 0 : -1}
              onClick={() => {
                if (canEdit) {
                  setActiveTabOverride("edit");
                }
              }}
              onKeyDown={handleTabKeyDown}
              className={[
                "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-2.5 py-2.5 text-center text-sm font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-base",
                activeTab === "edit"
                  ? "bg-[var(--primary)] text-[var(--on-primary)]"
                  : "text-[var(--text)] hover:bg-[var(--bg)]",
              ].join(" ")}
            >
              <FileEdit className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{canEdit ? "Edit Isi Gift" : "Edit (Terkunci)"}</span>
            </button>
          </div>

          {!canEdit ? (
            <p className="mt-2.5 text-xs leading-relaxed text-[var(--muted)]">
              Pengeditan isi gift terkunci otomatis saat status order{" "}
              <strong className="font-medium text-[var(--text)]">
                {STATUS_LABELS[normalizedStatus]}
              </strong>
              .
            </p>
          ) : null}
        </div>

        {/* Tab 1: Pembayaran & Status / Ringkasan Admin */}
        <section
          id="panel-payment"
          role="tabpanel"
          aria-labelledby="tab-payment"
          hidden={activeTab !== "payment"}
          className="mt-6 space-y-6"
        >
          {paymentBanner ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-2xl border border-[var(--primary)]/35 bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--text)]"
            >
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <p className="font-medium">{paymentBanner}</p>
            </div>
          ) : null}

          {effectiveAdminMode ? (
            <section
              aria-label="Ringkasan admin order"
              className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="space-y-1">
                <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                  Ringkasan Order (Mode Admin)
                </h2>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  Data pembeli, status bukti bayar, serta identitas tautan gift.
                  Pengeditan isi gift dapat dilakukan langsung di tab Edit Isi
                  Gift.
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--muted)]">Nama Pembeli</dt>
                  <dd className="mt-0.5 font-medium text-[var(--text)]">
                    {order.buyerName.trim() || "— (Order uji internal / belum diisi)"}
                  </dd>
                </div>

                <div>
                  <dt className="text-[var(--muted)]">WhatsApp Pembeli</dt>
                  <dd className="mt-0.5 font-mono font-medium text-[var(--text)]">
                    {order.buyerWhatsapp.trim()
                      ? `+${order.buyerWhatsapp.trim()}`
                      : "—"}
                  </dd>
                </div>

                <div>
                  <dt className="text-[var(--muted)]">Status Bukti Bayar</dt>
                  <dd className="mt-0.5 font-medium text-[var(--text)]">
                    {order.hasPaymentProof
                      ? formattedPaidAt
                        ? `Sudah diunggah (${formattedPaidAt})`
                        : "Sudah diunggah"
                      : "Belum diunggah"}
                  </dd>
                </div>

                <div>
                  <dt className="text-[var(--muted)]">Perlindungan Sandi</dt>
                  <dd className="mt-0.5 font-medium text-[var(--text)]">
                    {order.hasPassword
                      ? "Dilindungi kata sandi"
                      : "Tanpa kata sandi"}
                  </dd>
                </div>

                <div>
                  <dt className="text-[var(--muted)]">Public ID</dt>
                  <dd className="mt-0.5 break-all font-mono font-medium text-[var(--text)]">
                    {order.publicId.trim() || "Belum dibuat"}
                  </dd>
                </div>

                <div>
                  <dt className="text-[var(--muted)]">Custom Slug</dt>
                  <dd className="mt-0.5 break-all font-mono font-medium text-[var(--text)]">
                    {order.customSlug.trim()
                      ? `/g/${order.customSlug.trim()}`
                      : "Belum diatur (acak saat aktif)"}
                  </dd>
                </div>
              </dl>

              {giftPublicHref ? (
                <div className="border-t border-[var(--border)] pt-4">
                  <a
                    href={giftPublicHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <span>Buka Tautan Gift (/g/{giftPublicSlug})</span>
                    <ExternalLink
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                </div>
              ) : null}
            </section>
          ) : (
            <>
          {/* Ringkasan status saat ini */}
          {normalizedStatus === "draft" ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                Lengkapi dan kirim isi gift terlebih dahulu
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
                Order Anda masih berstatus Draf. Selesaikan pengisian konten dan
                setujui syarat layanan di tab Edit Isi Gift agar fitur unggah
                bukti pembayaran aktif.
              </p>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setActiveTabOverride("edit")}
                  className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  <FileEdit className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Lanjutkan Edit Isi Gift</span>
                </button>
              ) : null}
            </div>
          ) : normalizedStatus === "rejected" ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                Perlu perbaikan sebelum dilanjutkan
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
                Ikuti catatan Admin di atas, perbarui isi gift di tab Edit Isi
                Gift, lalu kirim ulang order Anda.
              </p>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setActiveTabOverride("edit")}
                  className="mt-4 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  <FileEdit className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Perbaiki Isi Gift</span>
                </button>
              ) : null}
            </div>
          ) : normalizedStatus === "in_review" ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-2">
                  <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                    Bukti pembayaran diterima — sedang ditinjau Admin
                  </h2>
                  <p className="text-base leading-relaxed text-[var(--muted)]">
                    Terima kasih! Admin sedang memverifikasi bukti pembayaran
                    dan memeriksa isi gift Anda. Setelah disetujui, tautan gift
                    final akan dikirimkan langsung ke WhatsApp Anda.
                  </p>
                  {formattedPaidAt ? (
                    <p className="text-sm text-[var(--muted)]">
                      Waktu unggah bukti: {formattedPaidAt}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : normalizedStatus === "active" ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-2">
                  <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                    Gift Anda sudah aktif!
                  </h2>
                  <p className="text-base leading-relaxed text-[var(--muted)]">
                    Pesanan ini telah disetujui dan diaktifkan oleh Admin.
                    Tautan gift final untuk dibagikan kepada penerima dikirimkan
                    langsung oleh Admin melalui WhatsApp Anda.
                  </p>
                  {formattedActiveExpiry ? (
                    <p className="text-sm text-[var(--muted)]">
                      Masa aktif gift berlaku hingga{" "}
                      <strong className="font-medium text-[var(--text)]">
                        {formattedActiveExpiry}
                      </strong>
                      .
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : normalizedStatus === "expired" ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                Order ini telah kedaluwarsa
              </h2>
              <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
                Masa aktif atau batas waktu draf order ini telah berakhir.
                Hubungi Admin melalui WhatsApp apabila Anda ingin menanyakan
                perpanjangan masa aktif, atau buat order baru.
              </p>
            </div>
          ) : null}

          {/* Detail pembayaran, QRIS, instruksi, dan unggah bukti */}
          {normalizedStatus !== "active" &&
          normalizedStatus !== "expired" &&
          normalizedStatus !== "deleted" ? (
            <section
              aria-label="Informasi pembayaran"
              className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            >
              {/* Nominal & QRIS */}
              <div className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                    Pembayaran Paket
                  </h2>
                  <p className="text-xl font-semibold text-[var(--primary)] sm:text-2xl">
                    {effectivePriceIdr > 0
                      ? formatRupiah(effectivePriceIdr)
                      : "Menyesuaikan paket aktif"}
                  </p>
                </div>

                {shouldRenderQrisImg ? (
                  <div className="space-y-2.5 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrisUrl}
                      alt="Kode QRIS pembayaran Temu Waktu Gift"
                      onError={() => setFailedQrisUrl(qrisUrl)}
                      className="mx-auto max-h-72 w-auto rounded-xl border border-[var(--border)] bg-white p-2.5 object-contain"
                    />
                    <p className="text-xs text-[var(--muted)]">
                      Pindai kode QRIS di atas melalui aplikasi e-wallet atau
                      mobile banking Anda sesuai nominal paket.
                    </p>
                  </div>
                ) : (
                  <div
                    role="note"
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-sm leading-relaxed text-[var(--text)]"
                  >
                    <div className="flex items-start gap-3">
                      <QrCode
                        className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-[var(--text)]">
                          {qrisUrl.length > 0
                            ? "Gambar QRIS belum dapat ditampilkan"
                            : "Kode QRIS tersedia melalui Admin"}
                        </p>
                        <p className="text-[var(--muted)]">
                          Ikuti instruksi pembayaran di bawah ini atau hubungi
                          Admin melalui WhatsApp untuk mendapatkan gambar QRIS
                          dan rincian transfer terbaru.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-[var(--text)]">
                    Instruksi Pembayaran
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--muted)]">
                    {payInstructions ||
                      "Lakukan pembayaran sesuai nominal paket di atas, lalu unggah tangkapan layar atau foto bukti pembayaran di halaman ini agar Admin dapat segera meninjau order Anda."}
                  </p>
                </div>

                {adminWaUrl ? (
                  <a
                    href={adminWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--primary)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <MessageCircle
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Konfirmasi via WhatsApp Admin</span>
                    <ExternalLink
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </a>
                ) : null}
              </div>

              {/* Unggah Bukti Pembayaran (khusus status awaiting_payment) */}
              {canUploadPaymentProof ? (
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="space-y-1">
                    <h3 className="font-serif text-xl font-semibold text-[var(--text)]">
                      Unggah Bukti Pembayaran
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--muted)]">
                      Format gambar JPEG, PNG, atau WebP. Gambar akan dikompres
                      otomatis sebelum diunggah ke folder privat Admin.
                    </p>
                  </div>

                  <div className="relative">
                    <input
                      id={proofInputId}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isProofBusy}
                      onChange={handleProofFileChange}
                      className="peer sr-only"
                    />

                    <label
                      htmlFor={proofInputId}
                      aria-disabled={isProofBusy}
                      className={[
                        "inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--primary)]",
                        isProofBusy ? "pointer-events-none opacity-65" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {isProofBusy ? (
                        <>
                          <LoaderCircle
                            className="h-5 w-5 shrink-0 motion-safe:animate-spin"
                            aria-hidden="true"
                          />
                          <span>
                            {proofUploadState.kind === "compressing"
                              ? "Mengompres bukti bayar..."
                              : "Mengunggah bukti bayar..."}
                          </span>
                        </>
                      ) : (
                        <>
                          <Upload
                            className="h-5 w-5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Pilih &amp; Unggah Bukti Bayar</span>
                        </>
                      )}
                    </label>
                  </div>

                  {isProofBusy ? (
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-sm text-[var(--muted)]"
                    >
                      {proofUploadState.kind === "compressing"
                        ? `Mengompres bukti bayar (${proofUploadState.filename})...`
                        : `Mengunggah bukti bayar (${proofUploadState.filename})...`}
                    </p>
                  ) : null}

                  {proofUploadState.kind === "error" ? (
                    <div
                      role="alert"
                      className="space-y-3 rounded-xl border border-[var(--primary)]/40 bg-[var(--bg)] p-4 text-sm text-[var(--text)]"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-semibold text-[var(--primary)]">
                            Gagal mengunggah bukti bayar
                          </p>
                          <p className="text-[var(--text)]">
                            {proofUploadState.message}
                          </p>
                        </div>
                      </div>

                      {lastProofFile ? (
                        <button
                          type="button"
                          onClick={handleRetryProofUpload}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                        >
                          <RotateCcw
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Coba Unggah Lagi</span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : adminWaUrl ? (
            <div>
              <a
                href={adminWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--surface)] px-5 py-3 text-base font-medium text-[var(--primary)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <MessageCircle
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <span>Hubungi Admin via WhatsApp</span>
                <ExternalLink
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              </a>
            </div>
          ) : null}
            </>
          )}

          {/* Tautan cepat Preview & Lacak (memakai <a> demi kompatibilitas _redirects Cloudflare) */}
          <section
            aria-label="Tautan cepat order"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <a
              href={previewHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-5 py-3 text-center text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {effectiveAdminMode
                  ? "Lihat Preview Mode Admin"
                  : "Lihat Preview Ber-watermark"}
              </span>
            </a>

            <a
              href={trackHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-5 py-3 text-center text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lacak Status Order</span>
            </a>
          </section>
        </section>

        {/* Tab 2: Edit Isi Gift (tetap terpasang selama canEdit === true agar isian tidak hilang saat pindah tab) */}
        {canEdit && template && initialContent ? (
          <section
            id="panel-edit"
            role="tabpanel"
            aria-labelledby="tab-edit"
            hidden={activeTab !== "edit"}
            className="mt-6"
          >
            <DynamicForm
              key={`${order.orderCode}:${effectiveAdminMode ? "admin" : "buyer"}`}
              template={template}
              mode={effectiveAdminMode ? "admin" : "buyer"}
              orderCode={order.orderCode}
              manageToken={effectiveAdminMode ? "" : token}
              adminSig={effectiveAdminMode ? adminSig : ""}
              initialContent={initialContent}
              initialTheme={initialTheme}
              initialBuyerName={order.buyerName}
              initialBuyerWhatsapp={order.buyerWhatsapp}
              initialCustomSlug={order.customSlug}
              initialHasPassword={order.hasPassword}
              initialPasswordHint={order.passwordHint}
              initialPhotos={initialPhotos}
              initialPhotoUrls={order.photoUrls}
              musicTracks={config?.musicTracks ?? []}
              priceIdr={effectivePriceIdr}
              orderStatus={normalizedStatus}
              termsVersion={config?.termsVersion}
              onOrderMutated={handleOrderMutated}
              onSubmitSuccess={handleSubmitSuccess}
            />
          </section>
        ) : null}
      </div>
    </ThemeProvider>
  );
}
