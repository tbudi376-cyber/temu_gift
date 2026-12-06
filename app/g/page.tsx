"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AlertCircle,
  Clock,
  Gift,
  Link2Off,
  PauseCircle,
  RefreshCw,
} from "lucide-react";
import { MusicPlayer } from "@/components/gift/MusicPlayer";
import { ReportDialog } from "@/components/gift/ReportDialog";
import { SceneRunner } from "@/components/gift/SceneRunner";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import {
  UnlockScene,
  type UnlockSubmitResult,
} from "@/components/gift/UnlockScene";
import {
  giftApi,
  type ApiErrorCode,
  type GetGiftResult,
} from "@/lib/api";
import { getTemplate } from "@/templates";
import type { TemplateDefinition } from "@/templates/types";

const UNLOCK_STORAGE_PREFIX = "twg_unlock_";
const VIEW_DEDUP_PREFIX = "twg_view_";
const VIEWER_KEY_STORAGE = "twg_viewer_key";
const VIEW_DEDUP_MS = 30 * 60 * 1000;
const CRAWLER_UA_PATTERN =
  /(googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|crawler|spider)/i;

function isLikelyCrawlerUserAgent(userAgent?: string): boolean {
  if (!userAgent) {
    return false;
  }
  return CRAWLER_UA_PATTERN.test(userAgent);
}

type GiftErrorCode = ApiErrorCode | "TEMPLATE_MISSING" | "CONTENT_INVALID";

type GiftPageState =
  | { status: "loading" }
  | { status: "error"; code: GiftErrorCode; message: string }
  | { status: "ready"; gift: GetGiftResult };

function subscribeNoop(): () => void {
  return () => {};
}

function extractSlugFromPathname(pathname: string): string {
  const withoutTrailing = pathname.replace(/\/+$/, "");
  if (withoutTrailing === "/g" || !withoutTrailing.startsWith("/g/")) {
    return "";
  }
  const rawSlug = withoutTrailing.slice(3);
  try {
    return decodeURIComponent(rawSlug).trim();
  } catch {
    return rawSlug.trim();
  }
}

function getUnlockStorageKey(slug: string): string {
  return `${UNLOCK_STORAGE_PREFIX}${encodeURIComponent(slug)}`;
}

function readStoredUnlockToken(slug: string): string | undefined {
  if (!slug || typeof window === "undefined") {
    return undefined;
  }
  const key = getUnlockStorageKey(slug);
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) {
      return undefined;
    }
    const parsed = JSON.parse(raw) as { token?: unknown; expiresAt?: unknown };
    if (
      typeof parsed?.token === "string" &&
      parsed.token.length > 0 &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now()
    ) {
      return parsed.token;
    }
    window.sessionStorage.removeItem(key);
    return undefined;
  } catch {
    return undefined;
  }
}

function writeStoredUnlockToken(
  slug: string,
  token: string,
  expiresAt: number,
): void {
  if (!slug || typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(
      getUnlockStorageKey(slug),
      JSON.stringify({ token, expiresAt }),
    );
  } catch {
    // Abaikan bila sessionStorage dibatasi (mis. Safari private mode)
  }
}

function clearStoredUnlockToken(slug: string): void {
  if (!slug || typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.removeItem(getUnlockStorageKey(slug));
  } catch {
    // Abaikan bila sessionStorage tidak tersedia
  }
}

function getOrCreateViewerKey(): string {
  const fallback = () =>
    `vk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  if (typeof window === "undefined") {
    return fallback();
  }

  try {
    const existing = window.localStorage.getItem(VIEWER_KEY_STORAGE);
    if (existing && existing.trim().length > 0) {
      return existing;
    }
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : fallback();
    window.localStorage.setItem(VIEWER_KEY_STORAGE, created);
    return created;
  } catch {
    return fallback();
  }
}

function shouldRecordView(publicId: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    const raw = window.localStorage.getItem(`${VIEW_DEDUP_PREFIX}${publicId}`);
    if (!raw) {
      return true;
    }
    const lastRecordedAt = Number(raw);
    if (
      Number.isFinite(lastRecordedAt) &&
      Date.now() - lastRecordedAt < VIEW_DEDUP_MS
    ) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

function markViewRecorded(publicId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      `${VIEW_DEDUP_PREFIX}${publicId}`,
      String(Date.now()),
    );
  } catch {
    // Abaikan bila localStorage tidak tersedia
  }
}

function GiftLoadingScreen() {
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
          <Gift className="h-6 w-6" />
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[var(--text)]">
          Menyiapkan hadiahmu...
        </h1>
        <p className="mt-2.5 text-base leading-relaxed text-[var(--muted)]">
          Membuka cerita dan kenangan spesial untukmu. Tunggu sebentar, ya.
        </p>
      </div>
    </main>
  );
}

interface GiftStatusScreenProps {
  icon: "expired" | "suspended" | "not_found" | "incomplete" | "error";
  title: string;
  description: string;
  onRetry?: () => void;
  showDemoLink?: boolean;
  showTrackLink?: boolean;
}

function GiftStatusScreen({
  icon,
  title,
  description,
  onRetry,
  showDemoLink = false,
  showTrackLink = false,
}: GiftStatusScreenProps) {
  const IconComponent =
    icon === "expired"
      ? Clock
      : icon === "suspended"
        ? PauseCircle
        : icon === "incomplete" || icon === "not_found"
          ? Link2Off
          : AlertCircle;

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
      <section
        role={icon === "error" ? "alert" : "status"}
        className="w-full max-w-md min-w-0 break-words rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
        >
          <IconComponent className="h-5 w-5" />
        </div>

        <h1 className="font-serif text-2xl font-semibold leading-snug text-[var(--text)]">
          {title}
        </h1>
        <p className="mt-3 break-words text-base leading-relaxed text-[var(--muted)]">
          {description}
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          ) : null}

          {showDemoLink ? (
            <Link
              href="/demo/birthday-story"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              Lihat Contoh Demo
            </Link>
          ) : null}

          {showTrackLink ? (
            <Link
              href="/lacak"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              Lacak Status Order
            </Link>
          ) : null}

          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </section>
    </main>
  );
}

export default function GiftPage() {
  const pathname = useSyncExternalStore(
    subscribeNoop,
    () => window.location.pathname,
    () => "",
  );

  const isHydrated = pathname !== "";
  const slug = isHydrated ? extractSlugFromPathname(pathname) : "";

  const [retryNonce, setRetryNonce] = useState(0);
  const [pageState, setPageState] = useState<GiftPageState>({
    status: "loading",
  });
  const recordedPublicIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!slug) {
      return;
    }

    let cancelled = false;

    async function loadGift() {
      const storedToken = readStoredUnlockToken(slug);
      try {
        const res = await giftApi.getGift({
          slug,
          unlockToken: storedToken,
        });

        if (cancelled) {
          return;
        }

        if (!res.ok) {
          if (
            res.error.code === "EXPIRED" ||
            res.error.code === "SUSPENDED" ||
            res.error.code === "NOT_FOUND"
          ) {
            clearStoredUnlockToken(slug);
          }
          setPageState({
            status: "error",
            code: res.error.code,
            message: res.error.message,
          });
          return;
        }

        if (res.data.locked && storedToken) {
          clearStoredUnlockToken(slug);
        }

        setPageState({ status: "ready", gift: res.data });
      } catch {
        if (cancelled) {
          return;
        }
        setPageState({
          status: "error",
          code: "INTERNAL",
          message:
            "Koneksi sedang sibuk atau terganggu. Ketuk tombol di bawah untuk mencoba membuka hadiah kembali.",
        });
      }
    }

    void loadGift();

    return () => {
      cancelled = true;
    };
  }, [slug, retryNonce]);

  const activePublicId =
    pageState.status === "ready" && !pageState.gift.locked
      ? pageState.gift.publicId
      : null;

  const handleFirstSceneStart = useCallback(() => {
    if (!activePublicId) {
      return;
    }
    if (
      typeof navigator !== "undefined" &&
      isLikelyCrawlerUserAgent(navigator.userAgent)
    ) {
      return;
    }
    if (recordedPublicIdsRef.current.has(activePublicId)) {
      return;
    }
    if (!shouldRecordView(activePublicId)) {
      recordedPublicIdsRef.current.add(activePublicId);
      return;
    }

    recordedPublicIdsRef.current.add(activePublicId);
    const viewerKey = getOrCreateViewerKey();
    markViewRecorded(activePublicId);
    void giftApi.view({ publicId: activePublicId, viewerKey }).catch(() => {});
  }, [activePublicId]);

  const handleRetry = () => {
    setPageState({ status: "loading" });
    setRetryNonce((prev) => prev + 1);
  };

  const handleUnlockSubmit = async (
    password: string,
  ): Promise<UnlockSubmitResult> => {
    const unlockRes = await giftApi.unlock({ slug, password });

    if (!unlockRes.ok) {
      if (
        unlockRes.error.code === "EXPIRED" ||
        unlockRes.error.code === "SUSPENDED" ||
        unlockRes.error.code === "NOT_FOUND"
      ) {
        clearStoredUnlockToken(slug);
        setPageState({
          status: "error",
          code: unlockRes.error.code,
          message: unlockRes.error.message,
        });
        return { ok: true };
      }
      if (unlockRes.error.code === "RATE_LIMITED") {
        return {
          ok: false,
          rateLimited: true,
          errorMessage: unlockRes.error.message,
        };
      }
      return {
        ok: false,
        errorMessage: unlockRes.error.message,
      };
    }

    writeStoredUnlockToken(
      slug,
      unlockRes.data.unlockToken,
      unlockRes.data.expiresAt,
    );

    const nextGiftRes = await giftApi.getGift({
      slug,
      unlockToken: unlockRes.data.unlockToken,
    });

    if (!nextGiftRes.ok) {
      if (
        nextGiftRes.error.code === "EXPIRED" ||
        nextGiftRes.error.code === "SUSPENDED" ||
        nextGiftRes.error.code === "NOT_FOUND"
      ) {
        clearStoredUnlockToken(slug);
        setPageState({
          status: "error",
          code: nextGiftRes.error.code,
          message: nextGiftRes.error.message,
        });
        return { ok: true };
      }

      return {
        ok: false,
        errorMessage: nextGiftRes.error.message,
      };
    }

    if (nextGiftRes.data.locked) {
      clearStoredUnlockToken(slug);
      return {
        ok: false,
        errorMessage:
          "Sesi pembuka belum dapat diverifikasi. Silakan masukkan kata sandi sekali lagi.",
      };
    }

    setPageState({ status: "ready", gift: nextGiftRes.data });
    return { ok: true };
  };

  const activeTheme =
    pageState.status === "ready" ? pageState.gift.theme : undefined;

  if (!isHydrated) {
    return (
      <ThemeProvider>
        <GiftLoadingScreen />
      </ThemeProvider>
    );
  }

  if (!slug) {
    return (
      <ThemeProvider>
        <GiftStatusScreen
          icon="incomplete"
          title="Tautan gift tidak lengkap"
          description="Alamat ini belum menyertakan kode gift. Pastikan kamu membuka tautan lengkap yang dibagikan oleh pengirim, atau jelajahi contoh demo kami."
          showDemoLink
        />
      </ThemeProvider>
    );
  }

  if (pageState.status === "loading") {
    return (
      <ThemeProvider>
        <GiftLoadingScreen />
      </ThemeProvider>
    );
  }

  if (pageState.status === "error") {
    if (pageState.code === "EXPIRED") {
      return (
        <ThemeProvider>
          <GiftStatusScreen
            icon="expired"
            title="Masa aktif gift telah berakhir"
            description="Halaman hadiah ini sudah melewati masa aktifnya dan sedang berada dalam masa tenggang atau telah diarsipkan. Jika kamu pengirimnya, hubungi admin untuk informasi perpanjangan masa aktif."
            showTrackLink
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "SUSPENDED") {
      return (
        <ThemeProvider>
          <GiftStatusScreen
            icon="suspended"
            title="Gift ini sedang ditangguhkan sementara"
            description="Akses ke halaman hadiah ini sedang dibatasi sementara waktu. Silakan hubungi pengirim atau admin apabila memerlukan bantuan lebih lanjut."
          />
        </ThemeProvider>
      );
    }

    if (pageState.code === "NOT_FOUND") {
      return (
        <ThemeProvider>
          <GiftStatusScreen
            icon="not_found"
            title="Gift tidak ditemukan"
            description="Periksa kembali tautan yang kamu buka — alamat mungkin salah ketik, belum diaktifkan admin, atau sudah dihapus setelah masa aktifnya berakhir."
            showDemoLink
          />
        </ThemeProvider>
      );
    }

    return (
      <ThemeProvider>
        <GiftStatusScreen
          icon="error"
          title="Belum berhasil memuat gift"
          description={
            pageState.message ||
            "Koneksi sedang sibuk atau terganggu. Ketuk tombol di bawah untuk mencoba membuka hadiah kembali."
          }
          onRetry={handleRetry}
        />
      </ThemeProvider>
    );
  }

  const { gift } = pageState;

  if (gift.locked) {
    return (
      <ThemeProvider theme={activeTheme}>
        <UnlockScene
          hint={gift.hint}
          onSubmitPassword={handleUnlockSubmit}
        />
      </ThemeProvider>
    );
  }

  const template = getTemplate(gift.templateId);
  if (!template) {
    return (
      <ThemeProvider theme={activeTheme}>
        <GiftStatusScreen
          icon="error"
          title="Template gift belum tersedia"
          description="Format template pada tautan hadiah ini tidak dikenali oleh pemutar saat ini."
        />
      </ThemeProvider>
    );
  }

  const parsedContent = template.contentSchema.safeParse(gift.content);
  if (!parsedContent.success) {
    return (
      <ThemeProvider theme={activeTheme}>
        <GiftStatusScreen
          icon="error"
          title="Isi gift belum dapat ditampilkan"
          description="Data cerita pada hadiah ini mengalami kendala format saat dimuat. Silakan coba muat ulang beberapa saat lagi."
          onRetry={handleRetry}
        />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider theme={activeTheme}>
      <SceneRunner
        key={gift.publicId}
        template={
          template as unknown as TemplateDefinition<Record<string, unknown>>
        }
        content={parsedContent.data as unknown as Record<string, unknown>}
        photoUrls={gift.photoUrls}
        onFirstSceneStart={handleFirstSceneStart}
      />
      <MusicPlayer
        music={parsedContent.data.music}
        musicTrack={gift.musicTrack}
      />
      <ReportDialog publicId={gift.publicId} />
    </ThemeProvider>
  );
}
