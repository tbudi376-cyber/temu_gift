"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Clock,
  KeyRound,
  LoaderCircle,
  PauseCircle,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import {
  giftApi,
  type ApiErrorCode,
  type OrderStatus,
  type TrackOrderResult,
} from "@/lib/api";
import type { GiftThemeConfig } from "@/lib/themes";
import { getTemplate } from "@/templates";

const DEFAULT_THEME: GiftThemeConfig = {
  presetId: "rose",
  motion: "calm",
};

const BASIC_ORDER_CODE_REGEX = /^TW-[A-Z0-9]{8}$/;

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "draft",
  "awaiting_payment",
  "in_review",
  "active",
  "expired",
  "rejected",
  "deleted",
]);

const trackLocationListeners = new Set<() => void>();

function subscribeTrackLocation(callback: () => void): () => void {
  trackLocationListeners.add(callback);
  window.addEventListener("popstate", callback);
  return () => {
    trackLocationListeners.delete(callback);
    window.removeEventListener("popstate", callback);
  };
}

function notifyTrackLocationChange(): void {
  trackLocationListeners.forEach((listener) => listener());
}

function extractOrderCodeFromTrackPath(pathname: string): string {
  const withoutTrailing = pathname.replace(/\/+$/, "");
  if (withoutTrailing === "/lacak" || !withoutTrailing.startsWith("/lacak/")) {
    return "";
  }
  const rest = withoutTrailing.slice("/lacak/".length);
  const firstSegment = rest.split("/")[0] ?? "";
  try {
    return decodeURIComponent(firstSegment).trim().toUpperCase();
  } catch {
    return firstSegment.trim().toUpperCase();
  }
}

function normalizeTrackStatus(raw: string): OrderStatus {
  if (VALID_ORDER_STATUSES.has(raw as OrderStatus)) {
    return raw as OrderStatus;
  }
  return "draft";
}

function getTemplateLabel(templateId: string): string {
  const template = getTemplate(templateId);
  if (template) {
    return template.name;
  }
  switch (templateId) {
    case "birthday-story":
      return "Birthday Story";
    case "anniversary":
      return "Anniversary";
    case "greeting-lite":
      return "Greeting Lite";
    default:
      return templateId || "Temu Waktu Gift";
  }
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

function getStatusDisplay(
  status: OrderStatus,
  isSuspended: boolean,
): { label: string; badgeClass: string } {
  if (status === "active" && isSuspended) {
    return {
      label: "Ditangguhkan Sementara",
      badgeClass: "bg-[var(--primary)] text-[var(--on-primary)]",
    };
  }
  switch (status) {
    case "draft":
      return {
        label: "Draf",
        badgeClass:
          "border border-[var(--border)] bg-[var(--bg)] text-[var(--text)]",
      };
    case "awaiting_payment":
      return {
        label: "Menunggu Pembayaran",
        badgeClass: "bg-[var(--primary)] text-[var(--on-primary)]",
      };
    case "in_review":
      return {
        label: "Sedang Ditinjau Admin",
        badgeClass:
          "border border-[var(--primary)] bg-[var(--bg)] text-[var(--primary)]",
      };
    case "active":
      return {
        label: "Aktif",
        badgeClass: "bg-[var(--primary)] text-[var(--on-primary)]",
      };
    case "rejected":
      return {
        label: "Perlu Perbaikan",
        badgeClass: "bg-[var(--primary)] text-[var(--on-primary)]",
      };
    case "expired":
      return {
        label: "Kedaluwarsa",
        badgeClass:
          "border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]",
      };
    case "deleted":
    default:
      return {
        label: "Dihapus",
        badgeClass:
          "border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]",
      };
  }
}

type TimelineStepState = "done" | "current" | "attention" | "upcoming";

interface TimelineStep {
  id: "draft" | "awaiting_payment" | "in_review" | "active";
  label: string;
  state: TimelineStepState;
  detail: string;
}

function buildTimelineSteps(
  status: OrderStatus,
  order: TrackOrderResult,
): TimelineStep[] {
  const createdText = formatDateTimeId(order.createdAt);
  const paidText = formatDateTimeId(order.paidAt);
  const reviewedText = formatDateTimeId(order.reviewedAt);
  const expiresText = formatDateTimeId(order.expiresAt);

  let draftState: TimelineStepState = "upcoming";
  let awaitingState: TimelineStepState = "upcoming";
  let reviewState: TimelineStepState = "upcoming";
  let activeState: TimelineStepState = "upcoming";

  switch (status) {
    case "draft":
      draftState = "current";
      break;
    case "awaiting_payment":
      draftState = "done";
      awaitingState = "current";
      break;
    case "in_review":
      draftState = "done";
      awaitingState = "done";
      reviewState = "current";
      break;
    case "active":
      draftState = "done";
      awaitingState = "done";
      reviewState = "done";
      activeState = order.isSuspended ? "attention" : "done";
      break;
    case "rejected":
      draftState = "done";
      awaitingState = "done";
      reviewState = "attention";
      break;
    case "expired":
      if (order.expiresAt.trim().length > 0) {
        draftState = "done";
        awaitingState = "done";
        reviewState = "done";
        activeState = "attention";
      } else if (order.paidAt.trim().length > 0) {
        draftState = "done";
        awaitingState = "done";
        reviewState = "attention";
      } else {
        draftState = "done";
        awaitingState = "attention";
      }
      break;
    default:
      draftState = "current";
      break;
  }

  return [
    {
      id: "draft",
      label: "Draf",
      state: draftState,
      detail: createdText
        ? `Dibuat pada ${createdText}`
        : "Isi gift sedang disiapkan oleh pembeli.",
    },
    {
      id: "awaiting_payment",
      label: "Menunggu Pembayaran",
      state: awaitingState,
      detail:
        awaitingState === "done"
          ? "Order telah dikirim untuk proses pembayaran."
          : awaitingState === "current"
            ? "Selesaikan pembayaran dan unggah bukti lewat Tautan Kelola."
            : awaitingState === "attention"
              ? "Batas penyimpanan atau pembayaran telah berakhir."
              : "Menunggu pengiriman draf oleh pembeli.",
    },
    {
      id: "in_review",
      label: "Sedang Ditinjau Admin",
      state: reviewState,
      detail:
        reviewState === "attention"
          ? status === "rejected"
            ? "Admin meminta perbaikan sebelum diaktifkan."
            : "Peninjauan berhenti karena batas waktu berakhir."
          : paidText
            ? `Bukti pembayaran masuk pada ${paidText}`
            : reviewState === "done" && reviewedText
              ? `Disetujui pada ${reviewedText}`
              : "Verifikasi pembayaran dan peninjauan oleh Admin.",
    },
    {
      id: "active",
      label: "Aktif",
      state: activeState,
      detail:
        status === "active" && order.isSuspended
          ? "Akses tautan gift sedang ditangguhkan sementara oleh Admin."
          : status === "expired" && expiresText
            ? `Masa aktif berakhir pada ${expiresText}`
            : expiresText
              ? `Masa aktif berlaku hingga ${expiresText}`
              : "Tautan gift siap dibuka oleh penerima.",
    },
  ];
}

function getStatusGuidance(
  status: OrderStatus,
  order: TrackOrderResult,
): {
  title: string;
  body: string;
  tone: "normal" | "attention";
  showManageAction: boolean;
} {
  const draftExpiryText = formatDateTimeId(order.draftExpiresAt);
  const paidAtText = formatDateTimeId(order.paidAt);
  const expiresAtText = formatDateTimeId(order.expiresAt);

  switch (status) {
    case "draft":
      return {
        title: "Lanjutkan pengisian melalui Tautan Kelola",
        body: draftExpiryText
          ? `Order Anda masih berstatus draf. Silakan lanjutkan pengisian konten dan kirim order lewat Tautan Kelola pribadi Anda sebelum ${draftExpiryText}.`
          : "Order Anda masih berstatus draf. Silakan lanjutkan pengisian konten dan kirim order lewat Tautan Kelola pribadi Anda.",
        tone: "normal",
        showManageAction: true,
      };
    case "awaiting_payment":
      return {
        title: "Selesaikan pembayaran melalui Tautan Kelola",
        body: draftExpiryText
          ? `Draf order sudah dikirim. Silakan selesaikan pembayaran dan unggah bukti pembayaran lewat Tautan Kelola pribadi Anda sebelum ${draftExpiryText}.`
          : "Draf order sudah dikirim. Silakan selesaikan pembayaran dan unggah bukti pembayaran lewat Tautan Kelola pribadi Anda.",
        tone: "normal",
        showManageAction: true,
      };
    case "in_review":
      return {
        title: "Bukti pembayaran sedang ditinjau Admin",
        body: paidAtText
          ? `Bukti pembayaran Anda telah diterima pada ${paidAtText} dan sedang ditinjau oleh Admin. Anda dapat memeriksa halaman ini kembali untuk melihat pembaruan status.`
          : "Bukti pembayaran Anda telah diterima dan sedang ditinjau oleh Admin. Anda dapat memeriksa halaman ini kembali untuk melihat pembaruan status.",
        tone: "normal",
        showManageAction: false,
      };
    case "active":
      if (order.isSuspended) {
        return {
          title: "Gift sedang ditangguhkan sementara oleh Admin",
          body: "Status order ini aktif, tetapi akses penerima ke tautan gift sedang ditangguhkan sementara oleh Admin. Silakan buka Tautan Kelola atau hubungi Admin bila membutuhkan informasi lebih lanjut.",
          tone: "attention",
          showManageAction: true,
        };
      }
      return {
        title: "Gift sudah aktif dan siap dibuka",
        body: expiresAtText
          ? `Gift Anda telah disetujui dan aktif hingga ${expiresAtText}. Tautan pribadi gift sudah dapat dibuka oleh penerima.`
          : "Gift Anda telah disetujui dan aktif. Tautan pribadi gift sudah dapat dibuka oleh penerima.",
        tone: "normal",
        showManageAction: false,
      };
    case "rejected":
      return {
        title: "Order memerlukan perbaikan",
        body: "Admin meminta beberapa penyesuaian sebelum gift dapat diaktifkan. Silakan buka Tautan Kelola pribadi Anda untuk melihat catatan Admin dan melakukan perbaikan.",
        tone: "attention",
        showManageAction: true,
      };
    case "expired":
      return {
        title: "Masa aktif telah berakhir",
        body: "Masa aktif gift atau batas penyimpanan order ini telah berakhir dan saat ini berada dalam masa tenggang atau sudah diarsipkan. Hubungi Admin bila Anda ingin memperpanjang masa aktif.",
        tone: "attention",
        showManageAction: true,
      };
    case "deleted":
    default:
      return {
        title: "Order sudah tidak tersedia",
        body: "Order ini telah dihapus dari sistem.",
        tone: "attention",
        showManageAction: false,
      };
  }
}

type TrackPageState =
  | { status: "idle" }
  | {
      status: "error";
      requestKey: string;
      code: ApiErrorCode;
      message: string;
    }
  | {
      status: "ready";
      requestKey: string;
      order: TrackOrderResult;
    };

export default function LacakPage() {
  const pathname = useSyncExternalStore(
    subscribeTrackLocation,
    () => window.location.pathname,
    () => "",
  );

  const isHydrated = pathname !== "";
  const urlOrderCode = isHydrated
    ? extractOrderCodeFromTrackPath(pathname)
    : "";

  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [inputCodeOverride, setInputCodeOverride] = useState<string | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [pageState, setPageState] = useState<TrackPageState>({ status: "idle" });

  const inputValue = inputCodeOverride ?? urlOrderCode;
  const currentRequestKey = urlOrderCode
    ? `${urlOrderCode}:${refreshNonce}`
    : "";

  const isFetching =
    isHydrated &&
    urlOrderCode.length > 0 &&
    (pageState.status === "idle" || pageState.requestKey !== currentRequestKey);

  useEffect(() => {
    const handlePopState = () => {
      setInputCodeOverride(null);
      setFormError(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!urlOrderCode) {
      return;
    }

    const requestKey = `${urlOrderCode}:${refreshNonce}`;
    let cancelled = false;

    async function loadOrderStatus() {
      const response = await giftApi.track({ orderCode: urlOrderCode });
      if (cancelled) {
        return;
      }

      if (!response.ok) {
        setPageState({
          status: "error",
          requestKey,
          code: response.error.code,
          message: response.error.message,
        });
        return;
      }

      setPageState({
        status: "ready",
        requestKey,
        order: response.data,
      });
    }

    void loadOrderStatus();

    return () => {
      cancelled = true;
    };
  }, [urlOrderCode, refreshNonce]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = inputValue.trim().toUpperCase();

    if (!normalized) {
      setFormError("Masukkan Kode Order terlebih dahulu, contoh: TW-ABCD2345.");
      inputRef.current?.focus();
      return;
    }

    if (!BASIC_ORDER_CODE_REGEX.test(normalized)) {
      setFormError(
        "Format Kode Order tidak valid. Gunakan awalan TW- diikuti 8 karakter huruf/angka, contoh: TW-ABCD2345.",
      );
      inputRef.current?.focus();
      return;
    }

    setFormError(null);
    setInputCodeOverride(null);

    if (normalized === urlOrderCode) {
      setRefreshNonce((prev) => prev + 1);
      return;
    }

    window.history.replaceState(
      null,
      "",
      `/lacak/${encodeURIComponent(normalized)}`,
    );
    notifyTrackLocationChange();
  };

  const handleRetry = () => {
    if (!urlOrderCode) {
      return;
    }
    setRefreshNonce((prev) => prev + 1);
  };

  return (
    <ThemeProvider theme={DEFAULT_THEME}>
      <div className="mx-auto min-h-[100dvh] w-full max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--primary)]">
              Pelacakan Order &middot; Temu Waktu Gift
            </p>
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Beranda
            </Link>
          </div>

          <h1 className="font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl">
            Lacak Status Order
          </h1>
          <p className="text-base leading-relaxed text-[var(--muted)]">
            Masukkan Kode Order untuk melihat perkembangan status tanpa
            menampilkan isi gift atau data pribadi.
          </p>
        </header>

        <main className="mt-6 space-y-6">
          <section
            aria-label="Formulir pencarian Kode Order"
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
          >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor={inputId}
                  className="block text-sm font-medium text-[var(--text)]"
                >
                  Kode Order
                </label>
                <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
                  <input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    value={inputValue}
                    onChange={(event) => {
                      setInputCodeOverride(event.target.value.toUpperCase());
                      if (formError) {
                        setFormError(null);
                      }
                    }}
                    placeholder="Contoh: TW-ABCD2345"
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={formError ? "true" : "false"}
                    aria-describedby={formError ? `${inputId}-error` : undefined}
                    className={[
                      "min-h-[48px] w-full flex-1 rounded-xl border bg-[var(--bg)] px-4 py-2.5 font-mono text-base uppercase text-[var(--text)] placeholder:font-sans placeholder:normal-case placeholder:text-[var(--muted)]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                      formError
                        ? "border-[var(--primary)]"
                        : "border-[var(--muted)]/70",
                    ].join(" ")}
                  />
                  <button
                    type="submit"
                    disabled={isFetching}
                    aria-busy={isFetching}
                    className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:opacity-60"
                  >
                    <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isFetching ? "Melacak..." : "Lacak Status"}</span>
                  </button>
                </div>

                {formError ? (
                  <p
                    id={`${inputId}-error`}
                    role="alert"
                    className="mt-2 text-sm font-medium text-[var(--primary)]"
                  >
                    {formError}
                  </p>
                ) : null}
              </div>
            </form>
          </section>

          {!isHydrated ? null : !urlOrderCode ? (
            <section
              aria-label="Petunjuk pelacakan order"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="flex items-start gap-3.5">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
                >
                  <Clock className="h-5 w-5" />
                </span>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--text)]">
                    Belum ada Kode Order yang dilacak
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    Ketik Kode Order berformat{" "}
                    <span className="font-mono font-medium text-[var(--text)]">
                      TW-XXXXXXXX
                    </span>{" "}
                    yang Anda terima setelah mengirim draf atau tersimpan di
                    pesan WhatsApp Anda.
                  </p>
                </div>
              </div>
            </section>
          ) : isFetching ? (
            <section
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-8 text-center sm:px-6"
            >
              <LoaderCircle
                className="mx-auto h-7 w-7 text-[var(--primary)] motion-safe:animate-spin"
                aria-hidden="true"
              />
              <h2 className="mt-4 font-serif text-xl font-semibold text-[var(--text)]">
                Memeriksa status order...
              </h2>
              <p className="mt-1.5 text-sm text-[var(--muted)]">
                Mengambil pembaruan terbaru untuk{" "}
                <span className="font-mono font-medium text-[var(--text)]">
                  {urlOrderCode}
                </span>
                .
              </p>
            </section>
          ) : pageState.status === "error" &&
            pageState.requestKey === currentRequestKey ? (
            <TrackErrorCard
              code={pageState.code}
              message={pageState.message}
              orderCode={urlOrderCode}
              onRetry={handleRetry}
              onFocusInput={() => inputRef.current?.focus()}
            />
          ) : pageState.status === "ready" &&
            pageState.requestKey === currentRequestKey ? (
            <TrackResultCard
              order={pageState.order}
              onRefresh={handleRetry}
            />
          ) : null}
        </main>
      </div>
    </ThemeProvider>
  );
}

interface TrackErrorCardProps {
  code: ApiErrorCode;
  message: string;
  orderCode: string;
  onRetry: () => void;
  onFocusInput: () => void;
}

function TrackErrorCard({
  code,
  message,
  orderCode,
  onRetry,
  onFocusInput,
}: TrackErrorCardProps) {
  let title = "Belum berhasil memeriksa status order";
  let description =
    message ||
    "Koneksi sedang sibuk atau terganggu. Ketuk tombol di bawah untuk mencoba lagi.";
  let showRetry = true;
  let showCreateOrder = false;
  let showFocusInput = false;
  let Icon = AlertCircle;

  if (code === "INVALID_INPUT") {
    title = "Format Kode Order tidak valid";
    description =
      message ||
      "Periksa kembali Kode Order Anda. Format yang benar diawali TW- diikuti 8 karakter huruf/angka, contoh: TW-ABCD2345.";
    showRetry = false;
    showFocusInput = true;
    Icon = AlertTriangle;
  } else if (code === "NOT_FOUND") {
    title = "Order tidak ditemukan";
    description = `Kode Order ${orderCode} tidak ditemukan atau sudah dihapus. Periksa kembali penulisan huruf dan angka pada Kode Order Anda.`;
    showRetry = false;
    showCreateOrder = true;
    showFocusInput = true;
    Icon = AlertTriangle;
  } else if (code === "RATE_LIMITED") {
    title = "Permintaan pelacakan dibatasi sementara";
    description =
      "Terlalu banyak permintaan pelacakan. Tunggu beberapa menit lalu coba lagi.";
    showRetry = true;
    Icon = ShieldAlert;
  }

  return (
    <section
      role="alert"
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 space-y-1.5">
          <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        {showRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        ) : null}

        {showFocusInput ? (
          <button
            type="button"
            onClick={onFocusInput}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Periksa Kode Order
          </button>
        ) : null}

        {showCreateOrder ? (
          <Link
            href="/pesan/birthday-story"
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Buat Order Baru
          </Link>
        ) : null}
      </div>
    </section>
  );
}

interface TrackResultCardProps {
  order: TrackOrderResult;
  onRefresh: () => void;
}

function TrackResultCard({ order, onRefresh }: TrackResultCardProps) {
  const status = normalizeTrackStatus(order.status);
  const templateLabel = getTemplateLabel(order.templateId);
  const statusDisplay = getStatusDisplay(status, order.isSuspended);
  const timelineSteps = buildTimelineSteps(status, order);
  const guidance = getStatusGuidance(status, order);

  const createdAtText = formatDateTimeId(order.createdAt);
  const updatedAtText = formatDateTimeId(order.updatedAt);
  const paidAtText = formatDateTimeId(order.paidAt);
  const reviewedAtText = formatDateTimeId(order.reviewedAt);
  const draftExpiresAtText = formatDateTimeId(order.draftExpiresAt);
  const expiresAtText = formatDateTimeId(order.expiresAt);

  return (
    <section
      aria-label={`Status order ${order.orderCode}`}
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
    >
      {/* Ringkasan Kode Order, template, dan badge status */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--muted)]">Kode Order</p>
          <h2 className="mt-0.5 break-all font-mono text-2xl font-semibold tracking-wide text-[var(--text)]">
            {order.orderCode}
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Template:{" "}
            <span className="font-medium text-[var(--text)]">
              {templateLabel}
            </span>
          </p>
        </div>

        <span
          className={[
            "inline-flex min-h-[34px] items-center rounded-full px-3.5 py-1 text-sm font-semibold",
            statusDisplay.badgeClass,
          ].join(" ")}
        >
          {statusDisplay.label}
        </span>
      </div>

      {/* Arahan spesifik sesuai status terkini */}
      <div
        role={guidance.tone === "attention" ? "alert" : "status"}
        className={[
          "mt-5 border-t border-[var(--border)] pt-5 text-sm leading-relaxed",
          guidance.tone === "attention" ? "border-l-4 border-l-[var(--primary)] pl-4" : "",
        ].join(" ")}
      >
        <p className="font-semibold text-[var(--text)]">{guidance.title}</p>
        <p className="mt-1 text-[var(--muted)]">{guidance.body}</p>
      </div>

      {/* Tahapan perjalanan order */}
      <div className="mt-6 border-t border-[var(--border)] pt-5">
        <h3 className="text-sm font-semibold text-[var(--text)]">
          Tahapan Perjalanan Order
        </h3>

        <ol className="mt-4 space-y-4">
          {timelineSteps.map((step, index) => {
            const isCurrent = step.state === "current";
            const isDone = step.state === "done";
            const isAttention = step.state === "attention";

            return (
              <li
                key={step.id}
                aria-current={isCurrent ? "step" : undefined}
                className="flex items-start gap-3"
              >
                <span
                  aria-hidden="true"
                  className={[
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    isDone
                      ? "bg-[var(--primary)] text-[var(--on-primary)]"
                      : isCurrent
                        ? "border-2 border-[var(--primary)] bg-[var(--bg)] text-[var(--primary)]"
                        : isAttention
                          ? "border-2 border-[var(--primary)] bg-[var(--surface)] text-[var(--primary)]"
                          : "border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]",
                  ].join(" ")}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isAttention ? (
                    order.isSuspended ? (
                      <PauseCircle className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )
                  ) : (
                    index + 1
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={[
                        "text-sm font-semibold",
                        step.state === "upcoming"
                          ? "text-[var(--muted)]"
                          : "text-[var(--text)]",
                      ].join(" ")}
                    >
                      {step.label}
                    </span>
                    {isCurrent ? (
                      <span className="text-xs font-medium text-[var(--primary)]">
                        (Tahap saat ini)
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-sm leading-relaxed text-[var(--muted)]">
                    {step.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Ringkasan waktu pembaruan tanpa data pribadi */}
      <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-5 text-sm sm:grid-cols-2">
        {createdAtText ? (
          <div>
            <dt className="text-[var(--muted)]">Order Dibuat</dt>
            <dd className="mt-0.5 font-medium text-[var(--text)]">
              {createdAtText}
            </dd>
          </div>
        ) : null}

        {updatedAtText ? (
          <div>
            <dt className="text-[var(--muted)]">Pembaruan Terakhir</dt>
            <dd className="mt-0.5 font-medium text-[var(--text)]">
              {updatedAtText}
            </dd>
          </div>
        ) : null}

        {paidAtText ? (
          <div>
            <dt className="text-[var(--muted)]">Bukti Bayar Masuk</dt>
            <dd className="mt-0.5 font-medium text-[var(--text)]">
              {paidAtText}
            </dd>
          </div>
        ) : null}

        {reviewedAtText ? (
          <div>
            <dt className="text-[var(--muted)]">Ditinjau Admin</dt>
            <dd className="mt-0.5 font-medium text-[var(--text)]">
              {reviewedAtText}
            </dd>
          </div>
        ) : null}

        {(status === "draft" || status === "awaiting_payment") &&
        draftExpiresAtText ? (
          <div>
            <dt className="text-[var(--muted)]">
              {status === "draft" ? "Batas Penyimpanan Draf" : "Batas Pembayaran"}
            </dt>
            <dd className="mt-0.5 font-medium text-[var(--text)]">
              {draftExpiresAtText}
            </dd>
          </div>
        ) : null}

        {expiresAtText ? (
          <div>
            <dt className="text-[var(--muted)]">Masa Aktif Hingga</dt>
            <dd className="mt-0.5 font-medium text-[var(--text)]">
              {expiresAtText}
            </dd>
          </div>
        ) : null}
      </dl>

      {/* Tombol aksi lanjutan */}
      <div className="mt-6 flex flex-col gap-3 border-t border-[var(--border)] pt-5 sm:flex-row">
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
        >
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Segarkan Status</span>
        </button>

        {guidance.showManageAction ? (
          <a
            href={`/kelola/${encodeURIComponent(order.orderCode)}`}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Buka Tautan Kelola</span>
          </a>
        ) : null}
      </div>
    </section>
  );
}
