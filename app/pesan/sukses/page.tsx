"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  KeyRound,
  LoaderCircle,
  MessageCircle,
  Search,
} from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { buildSaveToWhatsappUrl, formatRupiah } from "@/lib/order-schema";

interface OrderSuccessOncePayload {
  orderCode: string;
  manageToken: string;
  buyerWhatsapp: string;
  priceIdr: number;
  draftExpiresAt: string;
  templateId: string;
}

type SuccessPageState =
  | { status: "checking" }
  | { status: "empty" }
  | { status: "ready"; payload: OrderSuccessOncePayload; origin: string };

type CopyTarget = "code" | "link";

const ORDER_SUCCESS_SESSION_KEY = "twg_order_success_once";
const STRICT_MODE_HANDOFF_TTL_MS = 3000;

// Menyimpan handoff singkat di memori modul agar remount React StrictMode di dev tidak kehilangan tampilan sekali-tampil,
// sementara muat ulang halaman (reload) atau kunjungan langsung tetap membersihkan memori dan menampilkan layar kosong.
let consumedSuccessHandoff: {
  payload: OrderSuccessOncePayload;
  consumedAt: number;
} | null = null;

function parseSuccessPayload(raw: string): OrderSuccessOncePayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<OrderSuccessOncePayload>;
    if (
      typeof parsed?.orderCode === "string" &&
      parsed.orderCode.trim().length > 0 &&
      typeof parsed?.manageToken === "string" &&
      parsed.manageToken.trim().length > 0
    ) {
      return {
        orderCode: parsed.orderCode.trim(),
        manageToken: parsed.manageToken.trim(),
        buyerWhatsapp:
          typeof parsed.buyerWhatsapp === "string"
            ? parsed.buyerWhatsapp.trim()
            : "",
        priceIdr:
          typeof parsed.priceIdr === "number" && Number.isFinite(parsed.priceIdr)
            ? parsed.priceIdr
            : 0,
        draftExpiresAt:
          typeof parsed.draftExpiresAt === "string"
            ? parsed.draftExpiresAt.trim()
            : "",
        templateId:
          typeof parsed.templateId === "string" &&
          parsed.templateId.trim().length > 0
            ? parsed.templateId.trim()
            : "birthday-story",
      };
    }
  } catch {
    return null;
  }
  return null;
}

function consumeSuccessOncePayload(): OrderSuccessOncePayload | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(ORDER_SUCCESS_SESSION_KEY);
    if (raw) {
      window.sessionStorage.removeItem(ORDER_SUCCESS_SESSION_KEY);
      const parsed = parseSuccessPayload(raw);
      if (parsed) {
        consumedSuccessHandoff = {
          payload: parsed,
          consumedAt: Date.now(),
        };
        return parsed;
      }
    }
  } catch {
    // Abaikan pembatasan sessionStorage.
  }

  if (
    consumedSuccessHandoff &&
    Date.now() - consumedSuccessHandoff.consumedAt <= STRICT_MODE_HANDOFF_TTL_MS
  ) {
    return consumedSuccessHandoff.payload;
  }

  consumedSuccessHandoff = null;
  return null;
}

function formatDraftExpiryId(iso: string): string {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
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

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === "undefined" || !text) {
    return false;
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Lanjut ke fallback textarea di bawah.
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function PesanSuksesPage() {
  const [pageState, setPageState] = useState<SuccessPageState>({
    status: "checking",
  });
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const payload = consumeSuccessOncePayload();
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";

    const timerId = window.setTimeout(() => {
      consumedSuccessHandoff = null;
      if (payload) {
        setPageState({
          status: "ready",
          payload,
          origin,
        });
      } else {
        setPageState({ status: "empty" });
      }
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (target: CopyTarget, value: string) => {
    setCopyError(null);
    const copied = await copyTextToClipboard(value);
    if (!copied) {
      setCopyError(
        "Penyalinan otomatis tidak didukung di peramban ini. Pilih teks di atas lalu salin secara manual.",
      );
      return;
    }

    setCopiedTarget(target);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
      copyTimerRef.current = null;
    }, 2500);
  };

  return (
    <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        {pageState.status === "checking" ? (
          <section
            aria-live="polite"
            aria-busy="true"
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center"
          >
            <LoaderCircle
              className="mx-auto h-7 w-7 text-[var(--primary)] motion-safe:animate-spin"
              aria-hidden="true"
            />
            <p className="mt-4 text-base text-[var(--muted)]">
              Memuat detail order Anda...
            </p>
          </section>
        ) : pageState.status === "empty" ? (
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>

            <h1 className="mt-4 font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl">
              Tautan Kelola hanya tampil sekali
            </h1>

            <p className="mt-3 text-base leading-relaxed text-[var(--muted)]">
              Demi menjaga kerahasiaan isi gift Anda, Tautan Kelola hanya
              ditampilkan satu kali tepat setelah order dikirim. Jika Anda baru
              saja memuat ulang halaman ini atau membukanya secara langsung,
              silakan buka kembali tautan yang telah Anda simpan di WhatsApp.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/lacak"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Lacak Status Order</span>
              </Link>

              <Link
                href="/pesan/birthday-story"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Buat Order Baru
              </Link>
            </div>

            <div className="mt-5 border-t border-[var(--border)] pt-4">
              <Link
                href="/"
                className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--muted)] underline underline-offset-4 transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </section>
        ) : (
          (() => {
            const { payload, origin } = pageState;
            const encodedCode = encodeURIComponent(payload.orderCode);
            const encodedToken = encodeURIComponent(payload.manageToken);
            const managePath = `/kelola/${encodedCode}?t=${encodedToken}`;
            const previewPath = `/preview/${encodedCode}?t=${encodedToken}`;
            const manageFullUrl = origin ? `${origin}${managePath}` : managePath;
            const formattedExpiry = formatDraftExpiryId(payload.draftExpiresAt);
            const saveWhatsappUrl = buildSaveToWhatsappUrl({
              buyerWhatsapp: payload.buyerWhatsapp,
              orderCode: payload.orderCode,
              manageUrl: manageFullUrl,
              priceIdr: payload.priceIdr > 0 ? payload.priceIdr : undefined,
            });

            return (
              <article className="space-y-6">
                <header className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-[var(--primary)]">
                    <CheckCircle2
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Temu Waktu Gift</span>
                  </div>

                  <h1 className="font-serif text-2xl font-semibold leading-tight text-[var(--text)] sm:text-3xl">
                    Order berhasil dibuat
                  </h1>

                  <p className="text-base leading-relaxed text-[var(--muted)]">
                    Isi gift Anda sudah tersimpan. Simpan Kode Order dan Tautan
                    Kelola berikut sekarang agar Anda dapat melanjutkan
                    pembayaran dan memeriksa Preview kapan saja.
                  </p>
                </header>

                {/* Ringkasan nominal dan batas waktu draf */}
                <dl className="grid grid-cols-1 gap-3 border-y border-[var(--border)] py-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-[var(--muted)]">Nominal Paket</dt>
                    <dd className="mt-0.5 text-lg font-semibold text-[var(--text)]">
                      {formatRupiah(payload.priceIdr)}
                    </dd>
                  </div>
                  {formattedExpiry ? (
                    <div>
                      <dt className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Batas Waktu Draf</span>
                      </dt>
                      <dd className="mt-0.5 text-base font-medium text-[var(--text)]">
                        {formattedExpiry}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {/* Panel tunggal berisi Kode Order dan Tautan Kelola sekali-tampil */}
                <section
                  aria-label="Detail akses order"
                  className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
                >
                  {/* Kode Order */}
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--muted)]">
                          Kode Order
                        </p>
                        <p className="mt-1 break-all font-mono text-xl font-semibold tracking-wide text-[var(--text)] select-all sm:text-2xl">
                          {payload.orderCode}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          void handleCopy("code", payload.orderCode);
                        }}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                      >
                        {copiedTarget === "code" ? (
                          <>
                            <Check
                              className="h-4 w-4 shrink-0 text-[var(--primary)]"
                              aria-hidden="true"
                            />
                            <span className="text-[var(--primary)]">
                              Tersalin!
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Salin Kode</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Tautan Kelola rahasia */}
                  <div className="space-y-4 p-5 sm:p-6">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[var(--muted)]">
                        Tautan Kelola (Rahasia)
                      </p>
                      <p className="break-all rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 font-mono text-sm leading-relaxed text-[var(--text)] select-all">
                        {manageFullUrl}
                      </p>
                    </div>

                    <div
                      role="note"
                      className="flex items-start gap-2.5 border-l-2 border-[var(--primary)] pl-3.5 text-sm leading-relaxed text-[var(--text)]"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                        aria-hidden="true"
                      />
                      <p>
                        <strong className="font-semibold">
                          Hanya ditampilkan satu kali di halaman ini.
                        </strong>{" "}
                        Simpan tautan ini untuk Anda sendiri dan jangan bagikan
                        ke penerima hadiah, karena siapa pun yang memilikinya
                        dapat mengubah isi gift dan mengunggah bukti pembayaran.
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopy("link", manageFullUrl);
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                      >
                        {copiedTarget === "link" ? (
                          <>
                            <Check
                              className="h-4 w-4 shrink-0 text-[var(--primary)]"
                              aria-hidden="true"
                            />
                            <span className="text-[var(--primary)]">
                              Tersalin!
                            </span>
                          </>
                        ) : (
                          <>
                            <Copy
                              className="h-4 w-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Salin Tautan Kelola</span>
                          </>
                        )}
                      </button>
                    </div>

                    {copyError ? (
                      <p
                        role="alert"
                        className="text-sm font-medium text-[var(--primary)]"
                      >
                        {copyError}
                      </p>
                    ) : null}

                    <span className="sr-only" aria-live="polite">
                      {copiedTarget === "code"
                        ? "Kode Order berhasil disalin."
                        : copiedTarget === "link"
                          ? "Tautan Kelola berhasil disalin."
                          : ""}
                    </span>
                  </div>
                </section>

                {/* Tombol aksi utama dan lanjutan */}
                <section aria-label="Langkah selanjutnya" className="space-y-3">
                  <a
                    href={saveWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <MessageCircle
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Simpan ke WhatsApp saya</span>
                    <ExternalLink
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </a>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <a
                      href={managePath}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--primary)] bg-[var(--surface)] px-5 py-3 text-center text-base font-medium text-[var(--primary)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                    >
                      <span>Lanjut ke Pembayaran &amp; Kelola</span>
                    </a>

                    <a
                      href={previewPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-5 py-3 text-center text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                    >
                      <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Lihat Preview</span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </section>
              </article>
            );
          })()
        )}
      </main>
    </ThemeProvider>
  );
}
