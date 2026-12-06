"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { DynamicForm } from "@/components/order/DynamicForm";
import { TurnstileWidget } from "@/components/order/TurnstileWidget";
import { giftApi } from "@/lib/api";
import type {
  OrderStatus,
  PublicConfigData,
  PublicMusicTrack,
} from "@/lib/api/types";
import {
  bootstrapOrderWizardInitial,
  createBrowserOrderDraftStorage,
  startNewOrderSession,
  type ActiveOrderSession,
  type BootstrapInitialOutcome,
} from "@/lib/order-bootstrap";
import { formatRupiah } from "@/lib/order-schema";
import type { GiftThemeConfig } from "@/lib/themes";
import { isTurnstileEnabled } from "@/lib/turnstile";
import { getTemplate, type RegisteredTemplate } from "@/templates";
import type { AllTemplateId } from "@/templates/types";

export interface OrderWizardClientProps {
  templateId: AllTemplateId;
}

interface OrderSuccessOncePayload {
  orderCode: string;
  manageToken: string;
  buyerWhatsapp: string;
  priceIdr: number;
  draftExpiresAt: string;
  templateId: string;
}

type WizardPhase =
  | { status: "loading"; message: string }
  | BootstrapInitialOutcome;

const DEFAULT_THEME: GiftThemeConfig = {
  presetId: "rose",
  motion: "calm",
};

const ORDER_SUCCESS_SESSION_KEY = "twg_order_success_once";

const browserDraftStorage = createBrowserOrderDraftStorage();

// Deduplikasi pemuatan awal per template agar React StrictMode tidak memanggil getPublicConfig/getOrder dua kali bersamaan.
const inflightBootstrapMap = new Map<
  string,
  Promise<BootstrapInitialOutcome>
>();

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

function getOrStartInitialBootstrap(
  template: RegisteredTemplate,
  options?: { bypassDedupe?: boolean },
): Promise<BootstrapInitialOutcome> {
  if (!options?.bypassDedupe) {
    const existing = inflightBootstrapMap.get(template.id);
    if (existing) {
      return existing;
    }
  }

  const promise = bootstrapOrderWizardInitial({
    template,
    api: giftApi,
    storage: browserDraftStorage,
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
 * memulihkan draf tersimpan tanpa membuat order otomatis saat mount,
 * lalu membuat order draf hanya setelah pembeli mengetuk Mulai Susun Gift.
 */
export function OrderWizardClient({ templateId }: OrderWizardClientProps) {
  const router = useRouter();
  const template = getTemplate(templateId);
  const startHoneypotId = useId();

  const [phase, setPhase] = useState<WizardPhase>({
    status: "loading",
    message: "Menyiapkan formulir dan memeriksa draf tersimpan...",
  });
  const [startHoneypot, setStartHoneypot] = useState("");
  const [startTurnstileToken, setStartTurnstileToken] = useState("");
  const [startTurnstileResetKey, setStartTurnstileResetKey] = useState(0);
  const [isCreatingDraft, setIsCreatingDraft] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const [isResettingDraft, setIsResettingDraft] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetTurnstileToken, setResetTurnstileToken] = useState("");
  const [resetTurnstileResetKey, setResetTurnstileResetKey] = useState(0);

  const isMountedRef = useRef(true);
  const resetTriggerButtonRef = useRef<HTMLButtonElement | null>(null);
  const cancelResetButtonRef = useRef<HTMLButtonElement | null>(null);
  const turnstileActive = isTurnstileEnabled();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isConfirmingReset) {
      cancelResetButtonRef.current?.focus();
    }
  }, [isConfirmingReset]);

  const reloadInitialBootstrap = useCallback(() => {
    if (!template) {
      return;
    }

    setPhase({
      status: "loading",
      message: "Menyiapkan formulir dan memeriksa draf tersimpan...",
    });
    setIsConfirmingReset(false);
    setResetError(null);
    setStartError(null);

    void getOrStartInitialBootstrap(template, { bypassDedupe: true }).then(
      (outcome) => {
        if (!isMountedRef.current) {
          return;
        }
        setPhase(outcome);
      },
    );
  }, [template]);

  useEffect(() => {
    if (!template) {
      return;
    }

    let cancelled = false;
    void getOrStartInitialBootstrap(template).then((outcome) => {
      if (cancelled || !isMountedRef.current) {
        return;
      }
      setPhase(outcome);
    });

    return () => {
      cancelled = true;
    };
  }, [template]);

  const handleStartOrder = async () => {
    if (!template || phase.status !== "awaiting_start" || isCreatingDraft) {
      return;
    }

    setIsCreatingDraft(true);
    setStartError(null);

    try {
      const outcome = await startNewOrderSession({
        template,
        config: phase.config,
        api: giftApi,
        storage: browserDraftStorage,
        turnstileEnabled: turnstileActive,
        turnstileToken: startTurnstileToken,
        honeypot: startHoneypot,
      });

      if (!isMountedRef.current) {
        return;
      }

      if (!outcome.ok) {
        setStartError(outcome.message);
        setStartTurnstileToken("");
        setStartTurnstileResetKey((n) => n + 1);
        return;
      }

      setStartTurnstileToken("");
      setStartHoneypot("");
      setPhase({
        status: "ready",
        session: outcome.session,
        config: phase.config,
        configWarning: phase.configWarning,
      });
    } catch {
      if (isMountedRef.current) {
        setStartError(
          "Gagal memulai draf order. Periksa koneksi internet lalu coba lagi.",
        );
        setStartTurnstileToken("");
        setStartTurnstileResetKey((n) => n + 1);
      }
    } finally {
      if (isMountedRef.current) {
        setIsCreatingDraft(false);
      }
    }
  };

  const handleAbandonDraftFromError = () => {
    if (!template || phase.status !== "error") {
      return;
    }

    const stored = browserDraftStorage.readActiveDraft(template.id);
    browserDraftStorage.clearActiveDraft(template.id, stored?.orderCode);

    setStartError(null);
    setStartHoneypot("");
    setStartTurnstileToken("");
    setStartTurnstileResetKey((n) => n + 1);
    setPhase({
      status: "awaiting_start",
      config: phase.config,
      configWarning: phase.configWarning,
      notice: null,
    });
  };

  const handleStartNewDraft = async () => {
    if (!template || phase.status !== "ready" || isResettingDraft) {
      return;
    }

    const previousOrderCode = phase.session.orderCode;
    setIsResettingDraft(true);
    setResetError(null);

    try {
      const fresh = await startNewOrderSession({
        template,
        config: phase.config,
        api: giftApi,
        storage: browserDraftStorage,
        turnstileEnabled: turnstileActive,
        turnstileToken: resetTurnstileToken,
        honeypot: "",
        previousOrderCode,
      });

      if (!isMountedRef.current) {
        return;
      }

      if (!fresh.ok) {
        setResetError(fresh.message);
        setResetTurnstileToken("");
        setResetTurnstileResetKey((n) => n + 1);
        return;
      }

      setResetTurnstileToken("");
      setIsConfirmingReset(false);
      setPhase({
        status: "ready",
        session: fresh.session,
        config: phase.config,
        configWarning: phase.configWarning,
      });
    } catch {
      if (isMountedRef.current) {
        setResetError(
          "Gagal membuat draf baru. Periksa koneksi internet lalu coba lagi.",
        );
        setResetTurnstileToken("");
        setResetTurnstileResetKey((n) => n + 1);
      }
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
      browserDraftStorage.clearActiveDraft(template.id, result.orderCode);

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
          <section
            role="alert"
            className="w-full max-w-md break-words rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
          >
            <h1 className="font-serif text-2xl font-semibold text-[var(--text)]">
              Template tidak ditemukan
            </h1>
            <p className="mt-2 text-base leading-relaxed text-[var(--muted)]">
              Template yang Anda pilih belum tersedia untuk pemesanan.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              Kembali ke Beranda
            </Link>
          </section>
        </main>
      </ThemeProvider>
    );
  }

  const turnstileTheme =
    template.defaultTheme?.presetId === "midnight-gold" ? "dark" : "light";

  const readySession: ActiveOrderSession | null =
    phase.status === "ready" ? phase.session : null;
  const readyConfig: PublicConfigData | null =
    phase.status === "ready" ? phase.config : null;

  const effectivePriceIdr =
    readySession && readySession.priceIdr > 0
      ? readySession.priceIdr
      : readyConfig && readyConfig.priceIdr > 0
        ? readyConfig.priceIdr
        : null;
  const draftDays = readyConfig?.draftDays ?? null;
  const musicTracks: PublicMusicTrack[] = readyConfig?.musicTracks ?? [];
  const termsVersion = readyConfig?.termsVersion;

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
              className="-mx-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lihat Demo Template</span>
            </Link>

            <Link
              href="/lacak"
              className="-mx-1 inline-flex min-h-[44px] items-center rounded-lg px-1 text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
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

          {effectivePriceIdr !== null || draftDays ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[var(--border)] py-3 text-sm text-[var(--muted)]">
              {effectivePriceIdr !== null ? (
                <span>
                  Paket sekali bayar:{" "}
                  <strong className="font-semibold text-[var(--text)]">
                    {formatRupiah(effectivePriceIdr)}
                  </strong>
                </span>
              ) : null}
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
          ) : phase.status === "awaiting_start" ? (
            <div className="space-y-4">
              {phase.notice ? (
                <div
                  role="status"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--text)]"
                >
                  {phase.notice}
                </div>
              ) : null}

              {phase.configWarning ? (
                <div
                  role="status"
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm leading-relaxed text-[var(--muted)]"
                >
                  {phase.configWarning}
                </div>
              ) : null}

              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
                <h2 className="font-serif text-xl font-semibold text-[var(--text)]">
                  Siap menyusun {template.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  Tanpa perlu buat akun — Anda akan mendapat Kode Order &amp;
                  Tautan Kelola pribadi.
                </p>

                <dl className="mt-5 grid gap-3 border-y border-[var(--border)] py-4 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-[var(--muted)]">Paket sekali bayar</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      {phase.config?.priceIdr && phase.config.priceIdr > 0
                        ? formatRupiah(phase.config.priceIdr)
                        : "Menyesuaikan tarif paket aktif"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">Kuota foto</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      Maks. {template.maxPhotos} foto
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">Penyimpanan draf</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--text)]">
                      {phase.config?.draftDays && phase.config.draftDays > 0
                        ? `Draf tersimpan ${phase.config.draftDays} hari`
                        : "Draf tersimpan di perangkat ini"}
                    </dd>
                  </div>
                </dl>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleStartOrder();
                  }}
                  noValidate
                  className="mt-5 space-y-4"
                >
                  {/* Field honeypot anti-spam tersembunyi */}
                  <div aria-hidden="true" className="sr-only">
                    <label htmlFor={startHoneypotId}>Situs web</label>
                    <input
                      id={startHoneypotId}
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={startHoneypot}
                      onChange={(event) => setStartHoneypot(event.target.value)}
                    />
                  </div>

                  <TurnstileWidget
                    theme={turnstileTheme}
                    resetKey={startTurnstileResetKey}
                    onTokenChange={(token) => {
                      setStartTurnstileToken(token);
                      if (token && startError) {
                        setStartError(null);
                      }
                    }}
                  />

                  {startError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-3 text-sm text-[var(--text)]"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words leading-relaxed">
                        {startError}
                      </span>
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    disabled={isCreatingDraft}
                    aria-busy={isCreatingDraft}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:w-auto"
                  >
                    {isCreatingDraft ? (
                      <LoaderCircle
                        className="h-4 w-4 shrink-0 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>
                      {isCreatingDraft
                        ? "Menyiapkan draf..."
                        : "Mulai Susun Gift"}
                    </span>
                  </button>
                </form>
              </section>
            </div>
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
                  <p className="break-words text-base leading-relaxed text-[var(--muted)]">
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
                  onClick={reloadInitialBootstrap}
                  className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                >
                  <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Coba Lagi</span>
                </button>

                {phase.canAbandonStoredDraft ? (
                  <button
                    type="button"
                    onClick={handleAbandonDraftFromError}
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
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
                      <p className="break-words font-medium text-[var(--text)]">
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
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3.5 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                          >
                            <span>Lanjut ke Pembayaran</span>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        ) : null}

                        <button
                          ref={resetTriggerButtonRef}
                          type="button"
                          onClick={() => {
                            setIsConfirmingReset(true);
                            setResetError(null);
                            setResetTurnstileToken("");
                          }}
                          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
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
                    <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3">
                      <p className="text-sm text-[var(--text)]">
                        Mulai formulir baru dari awal? Draf{" "}
                        <strong>{phase.session.orderCode}</strong> tidak akan
                        dibuka otomatis lagi di perangkat ini.
                      </p>

                      {turnstileActive ? (
                        <TurnstileWidget
                          theme={turnstileTheme}
                          resetKey={resetTurnstileResetKey}
                          onTokenChange={(token) => {
                            setResetTurnstileToken(token);
                            if (token && resetError) {
                              setResetError(null);
                            }
                          }}
                        />
                      ) : null}

                      {resetError ? (
                        <div
                          role="alert"
                          className="flex items-start gap-2.5 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-3 text-sm text-[var(--text)]"
                        >
                          <AlertCircle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 break-words leading-relaxed">
                            Gagal membuat draf baru: {resetError}
                          </span>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isResettingDraft}
                          aria-busy={isResettingDraft}
                          onClick={() => {
                            void handleStartNewDraft();
                          }}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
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
                          ref={cancelResetButtonRef}
                          type="button"
                          disabled={isResettingDraft}
                          onClick={() => {
                            setIsConfirmingReset(false);
                            setResetError(null);
                            setResetTurnstileToken("");
                            window.requestAnimationFrame(() => {
                              resetTriggerButtonRef.current?.focus();
                            });
                          }}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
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
