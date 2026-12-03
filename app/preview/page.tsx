"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Eye,
  FileEdit,
  KeyRound,
  Link2Off,
  RefreshCw,
} from "lucide-react";
import { MusicPlayer } from "@/components/gift/MusicPlayer";
import { SceneRunner } from "@/components/gift/SceneRunner";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { Watermark } from "@/components/gift/Watermark";
import {
  giftApi,
  type ApiErrorCode,
  type GetPreviewResult,
} from "@/lib/api";
import { getTemplate } from "@/templates";
import type { TemplateDefinition } from "@/templates/types";

type PreviewPageState =
  | { status: "loading" }
  | { status: "error"; requestKey: string; code: ApiErrorCode; message: string }
  | { status: "ready"; requestKey: string; preview: GetPreviewResult };

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => {
    window.removeEventListener("popstate", callback);
  };
}

function extractOrderCodeFromPreviewPath(pathname: string): string {
  const withoutTrailing = pathname.replace(/\/+$/, "");
  if (withoutTrailing === "/preview" || !withoutTrailing.startsWith("/preview/")) {
    return "";
  }
  const rest = withoutTrailing.slice("/preview/".length);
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

function buildManageHref(
  orderCode: string,
  auth: { token: string; adminSig: string },
): string {
  if (auth.adminSig) {
    return `/kelola/${encodeURIComponent(orderCode)}?a=${encodeURIComponent(auth.adminSig)}`;
  }
  return `/kelola/${encodeURIComponent(orderCode)}?t=${encodeURIComponent(auth.token)}`;
}

function PreviewLoadingScreen() {
  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
      <div
        role="status"
        aria-live="polite"
        className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-8"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)] motion-safe:animate-pulse"
        >
          <Eye className="h-6 w-6" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[var(--text)]">
          Menyiapkan Preview gift...
        </h1>
        <p className="mt-2.5 text-base leading-relaxed text-[var(--muted)]">
          Memuat isi draf dan tema gift Anda. Tunggu sebentar, ya.
        </p>
      </div>
    </main>
  );
}

interface PreviewStatusScreenProps {
  icon: "incomplete" | "not_found" | "forbidden" | "expired" | "draft" | "error";
  title: string;
  description: string;
  manageHref?: string;
  manageLabel?: string;
  trackHref?: string;
  onRetry?: () => void;
  showCreateOrderLink?: boolean;
}

function PreviewStatusScreen({
  icon,
  title,
  description,
  manageHref,
  manageLabel = "Kembali ke Tautan Kelola",
  trackHref,
  onRetry,
  showCreateOrderLink = false,
}: PreviewStatusScreenProps) {
  const IconComponent =
    icon === "expired"
      ? Clock
      : icon === "forbidden"
        ? KeyRound
        : icon === "draft"
          ? FileEdit
          : icon === "incomplete" || icon === "not_found"
            ? Link2Off
            : AlertCircle;

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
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
          {manageHref ? (
            <a
              href={manageHref}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{manageLabel}</span>
            </a>
          ) : null}

          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className={
                manageHref
                  ? "inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  : "inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              }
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

          {trackHref ? (
            <a
              href={trackHref}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Lacak Status Order
            </a>
          ) : (
            <Link
              href="/lacak"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Lacak Status Order
            </Link>
          )}

          <Link
            href="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-4 py-2 text-sm font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function PreviewPage() {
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
    ? extractOrderCodeFromPreviewPath(pathname)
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

  const [retryNonce, setRetryNonce] = useState(0);
  const [pageState, setPageState] = useState<PreviewPageState>({
    status: "loading",
  });

  useEffect(() => {
    if (!orderCode || !credentialKey) {
      return;
    }

    const requestKey = `${orderCode}:${credentialKey}`;
    let cancelled = false;

    async function loadPreview() {
      const response = await giftApi.getPreview({
        orderCode,
        ...(adminSig ? { adminSig } : { token }),
      });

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
        preview: response.data,
      });
    }

    void loadPreview();

    return () => {
      cancelled = true;
    };
  }, [orderCode, credentialKey, adminSig, token, retryNonce]);

  const handleRetry = () => {
    setPageState({ status: "loading" });
    setRetryNonce((prev) => prev + 1);
  };

  if (!isHydrated) {
    return (
      <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
        <PreviewLoadingScreen />
      </ThemeProvider>
    );
  }

  if (!orderCode || !credentialKey) {
    const missingDetail =
      orderCode && !credentialKey
        ? `Kode Order ${orderCode} terbaca, tetapi token rahasia (?t=...) atau tanda tangan admin (?a=...) belum disertakan pada tautan ini.`
        : !orderCode && credentialKey
          ? "Kredensial tautan terbaca, tetapi Kode Order pada alamat tautan belum lengkap."
          : "Alamat ini belum menyertakan Kode Order dan token rahasia atau tanda tangan admin.";

    return (
      <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
        <PreviewStatusScreen
          icon="incomplete"
          title="Tautan Preview belum lengkap"
          description={`${missingDetail} Buka Preview langsung dari Tautan Kelola yang Anda simpan saat memesan.`}
          trackHref={
            orderCode ? `/lacak/${encodeURIComponent(orderCode)}` : undefined
          }
          showCreateOrderLink
        />
      </ThemeProvider>
    );
  }

  const manageHref = buildManageHref(orderCode, { token, adminSig });
  const trackHref = `/lacak/${encodeURIComponent(orderCode)}`;

  if (pageState.status === "loading" || pageState.requestKey !== currentRequestKey) {
    return (
      <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
        <PreviewLoadingScreen />
      </ThemeProvider>
    );
  }

  if (pageState.status === "error") {
    if (pageState.code === "NOT_FOUND") {
      return (
        <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
          <PreviewStatusScreen
            icon="not_found"
            title="Order tidak ditemukan"
            description="Kode Order pada tautan Preview ini tidak ditemukan atau sudah dihapus. Pastikan alamat tautan yang Anda buka lengkap tanpa ada karakter yang terpotong."
            showCreateOrderLink
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "FORBIDDEN") {
      return (
        <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
          <PreviewStatusScreen
            icon="forbidden"
            title={
              isAdminMode
                ? "Tanda tangan Admin tidak valid"
                : "Token Preview tidak sesuai"
            }
            description={
              isAdminMode
                ? "Tanda tangan admin (?a=) pada tautan Preview ini tidak cocok atau sudah tidak berlaku. Buat ulang tautan Mode Admin dari menu Admin di Google Sheets."
                : "Token rahasia pada tautan ini tidak cocok dengan Kode Order tersebut. Pastikan Anda membuka tautan Preview langsung dari Tautan Kelola yang tersimpan di WhatsApp Anda."
            }
            trackHref={trackHref}
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "EXPIRED") {
      return (
        <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
          <PreviewStatusScreen
            icon="expired"
            title="Masa berlaku draf telah berakhir"
            description="Draf order ini telah melewati batas waktu penyimpanan dan tidak lagi dapat dibuka sebagai Preview. Anda dapat membuat order baru kapan saja."
            showCreateOrderLink
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "INVALID_INPUT") {
      return (
        <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
          <PreviewStatusScreen
            icon="incomplete"
            title="Format Kode Order tidak valid"
            description={
              pageState.message ||
              "Periksa kembali format Kode Order pada tautan Preview Anda."
            }
          />
        </ThemeProvider>
      );
    }

    return (
      <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
        <PreviewStatusScreen
          icon="error"
          title="Belum berhasil memuat Preview"
          description={
            pageState.message ||
            "Koneksi sedang sibuk atau terganggu. Ketuk tombol di bawah untuk mencoba memuat Preview kembali."
          }
          manageHref={manageHref}
          trackHref={trackHref}
          onRetry={handleRetry}
        />
      </ThemeProvider>
    );
  }

  const { preview } = pageState;
  const effectiveMode =
    preview.accessMode === "admin" || isAdminMode ? "admin" : "buyer";
  const template = getTemplate(preview.templateId);

  if (!template) {
    return (
      <ThemeProvider theme={preview.theme}>
        <PreviewStatusScreen
          icon="error"
          title="Template gift belum tersedia"
          description="Template pada order ini belum dikenali oleh pemutar Preview saat ini."
          manageHref={manageHref}
          manageLabel={
            effectiveMode === "admin"
              ? "Edit Order (Mode Admin)"
              : "Kembali ke Tautan Kelola"
          }
          trackHref={trackHref}
        />
      </ThemeProvider>
    );
  }

  const parsedContent = template.contentSchema.safeParse(preview.content);
  if (!parsedContent.success) {
    return (
      <ThemeProvider theme={preview.theme}>
        <PreviewStatusScreen
          icon="draft"
          title="Isi gift belum lengkap untuk Preview"
          description="Draf gift ini masih memiliki bagian wajib yang belum lengkap (seperti nama penerima, nama pengirim, atau isi utama cerita dan penutup). Lengkapi isiannya terlebih dahulu di Tautan Kelola agar Preview penuh dapat ditampilkan."
          manageHref={manageHref}
          manageLabel={
            effectiveMode === "admin"
              ? "Lengkapi di Edit Order (Mode Admin)"
              : "Lengkapi di Tautan Kelola"
          }
          trackHref={trackHref}
        />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={preview.theme}>
      <Watermark
        orderCode={preview.orderCode}
        backToManageHref={manageHref}
        mode={effectiveMode}
        status={preview.status}
      />
      <SceneRunner
        key={preview.orderCode}
        template={
          template as unknown as TemplateDefinition<Record<string, unknown>>
        }
        content={parsedContent.data as unknown as Record<string, unknown>}
        photoUrls={preview.photoUrls}
      />
      <MusicPlayer
        music={parsedContent.data.music}
        musicTrack={preview.musicTrack}
      />
    </ThemeProvider>
  );
}
