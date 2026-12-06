"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AlertCircle, CheckCircle2, Flag, X } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { TurnstileWidget } from "@/components/order/TurnstileWidget";
import {
  giftApi,
  type ReportReason,
  type ReportResult,
} from "@/lib/api";
import { canSubmitWithTurnstile, isTurnstileEnabled } from "@/lib/turnstile";

export interface ReportReasonOption {
  value: ReportReason;
  label: string;
}

export const REPORT_REASON_OPTIONS: readonly ReportReasonOption[] = [
  { value: "harassment", label: "Pelecehan atau intimidasi" },
  { value: "unauthorized_photo", label: "Foto digunakan tanpa izin" },
  { value: "inappropriate_content", label: "Konten tidak pantas atau dewasa" },
  { value: "hate_speech", label: "Ujaran kebencian atau diskriminasi" },
  { value: "spam_scam", label: "Spam atau penipuan" },
  { value: "other", label: "Alasan lainnya" },
] as const;

const MAX_REPORT_NOTE_LENGTH = 500;
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface ReportDialogProps {
  publicId: string;
}

/**
 * Tombol pemicu kecil di pojok kiri bawah /g beserta dialog modal aksesibel
 * untuk melaporkan konten gift yang melanggar ketentuan.
 */
export function ReportDialog({ publicId }: ReportDialogProps) {
  const theme = useGiftTheme();
  const dialogId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const noteId = useId();
  const honeypotId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const doneCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const isSubmittingRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<ReportResult | null>(
    null,
  );
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const handleOpen = () => {
    setSelectedReason("");
    setNote("");
    setHoneypot("");
    setErrorMessage(null);
    setSubmittedReport(null);
    isSubmittingRef.current = false;
    setIsSubmitting(false);
    setTurnstileToken("");
    setTurnstileResetKey((prev) => prev + 1);
    setIsOpen(true);
  };

  const handleClose = () => {
    if (isSubmittingRef.current || isSubmitting) {
      return;
    }
    setIsOpen(false);
  };

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTarget = closeButtonRef.current ?? dialogRef.current;
    focusTarget?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!isSubmittingRef.current) {
          setIsOpen(false);
        }
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => {
          if (el.getAttribute("aria-hidden") === "true") {
            return false;
          }
          if (el.closest('[aria-hidden="true"]')) {
            return false;
          }
          const styles = window.getComputedStyle(el);
          return styles.display !== "none" && styles.visibility !== "hidden";
        });

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && typeof previousFocus.focus === "function") {
        previousFocus.focus();
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && submittedReport) {
      doneCloseButtonRef.current?.focus();
    }
  }, [isOpen, submittedReport]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    if (honeypot.trim().length > 0) {
      setErrorMessage(
        "Permintaan tidak dapat diproses. Silakan muat ulang halaman.",
      );
      return;
    }

    if (!selectedReason) {
      setErrorMessage("Pilih salah satu alasan laporan terlebih dahulu.");
      return;
    }

    const trimmedNote = note.trim();
    if (trimmedNote.length > MAX_REPORT_NOTE_LENGTH) {
      setErrorMessage(
        `Catatan laporan maksimal ${MAX_REPORT_NOTE_LENGTH} karakter.`,
      );
      return;
    }

    const turnstileCheck = canSubmitWithTurnstile({
      enabled: isTurnstileEnabled(),
      token: turnstileToken,
    });
    if (!turnstileCheck.allowed) {
      setErrorMessage(turnstileCheck.errorMessage);
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await giftApi.report({
        publicId,
        reason: selectedReason,
        note: trimmedNote.length > 0 ? trimmedNote : undefined,
        turnstileToken: turnstileToken.trim() || undefined,
        honeypot,
      });

      if (!res.ok) {
        if (res.error.code === "RATE_LIMITED") {
          setErrorMessage(
            res.error.message ||
              "Terlalu banyak laporan dalam waktu singkat. Silakan coba lagi nanti.",
          );
        } else {
          setErrorMessage(
            res.error.message ||
              "Laporan belum dapat dikirim. Silakan coba lagi.",
          );
        }
        setTurnstileToken("");
        setTurnstileResetKey((prev) => prev + 1);
        return;
      }

      setSubmittedReport(res.data);
    } catch {
      setErrorMessage(
        "Gagal menghubungi layanan. Periksa koneksi internet lalu coba lagi.",
      );
      setTurnstileToken("");
      setTurnstileResetKey((prev) => prev + 1);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const dialogToneClass = theme.preset.isDark
    ? "border-[var(--muted)]/45 shadow-lg shadow-black/40"
    : "border-[var(--border)] shadow-xl";
  const triggerToneClass = theme.preset.isDark
    ? "border-[var(--muted)]/45"
    : "border-[var(--border)]";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? dialogId : undefined}
        className={[
          "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-30 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border bg-[var(--bg)]/95 px-2.5 py-2 text-xs text-[var(--muted)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none",
          triggerToneClass,
        ].join(" ")}
      >
        <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Laporkan</span>
      </button>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isSubmitting) {
              handleClose();
            }
          }}
        >
          <div
            ref={dialogRef}
            id={dialogId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            tabIndex={-1}
            className={[
              "flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border bg-[var(--surface)] text-[var(--text)] sm:rounded-2xl",
              dialogToneClass,
            ].join(" ")}
          >
            <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2
                  id={titleId}
                  className="font-serif text-lg font-semibold leading-snug text-[var(--text)] sm:text-xl"
                >
                  Laporkan Konten Gift
                </h2>
                <p
                  id={descriptionId}
                  className="mt-1 text-sm leading-relaxed text-[var(--muted)]"
                >
                  Bantu kami menjaga layanan tetap aman. Laporanmu akan ditinjau
                  oleh admin.
                </p>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                aria-label="Tutup dialog laporan"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] text-[var(--text)] transition-colors hover:border-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            {submittedReport ? (
              <div
                role="status"
                className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-6"
              >
                <div className="flex flex-col items-center text-center">
                  <span
                    aria-hidden="true"
                    className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
                  >
                    <CheckCircle2 className="h-6 w-6" />
                  </span>
                  <h3 className="font-serif text-lg font-semibold text-[var(--text)]">
                    Laporan telah diterima
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                    Terima kasih sudah memberi tahu kami. Tim admin akan segera
                    meninjau konten gift ini.
                  </p>
                  <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs text-[var(--muted)]">
                    Kode laporan:{" "}
                    <span className="font-medium text-[var(--text)]">
                      {submittedReport.reportId}
                    </span>
                  </p>
                </div>

                <div className="pb-[max(0.25rem,env(safe-area-inset-bottom))]">
                  <button
                    ref={doneCloseButtonRef}
                    type="button"
                    onClick={handleClose}
                    className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  void handleSubmit(event);
                }}
                noValidate
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                {/* Field honeypot anti-spam tersembunyi */}
                <div aria-hidden="true" className="sr-only">
                  <label htmlFor={honeypotId}>Situs web</label>
                  <input
                    id={honeypotId}
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(event) => setHoneypot(event.target.value)}
                  />
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  {errorMessage ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-3 text-sm text-[var(--text)]"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words leading-relaxed">
                        {errorMessage}
                      </span>
                    </div>
                  ) : null}

                  <fieldset className="space-y-2">
                    <legend className="mb-2 text-sm font-medium text-[var(--text)]">
                      Pilih alasan laporan
                    </legend>
                    <div className="space-y-2">
                      {REPORT_REASON_OPTIONS.map((option) => {
                        const isChecked = selectedReason === option.value;
                        return (
                          <label
                            key={option.value}
                            className={[
                              "flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors motion-reduce:transition-none",
                              isChecked
                                ? "border-[var(--primary)] bg-[var(--bg)] font-medium text-[var(--text)]"
                                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--muted)]",
                            ].join(" ")}
                          >
                            <input
                              type="radio"
                              name="report-reason"
                              value={option.value}
                              checked={isChecked}
                              onChange={() => {
                                setSelectedReason(option.value);
                                setErrorMessage(null);
                              }}
                              className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                            />
                            <span>{option.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={noteId}
                        className="text-sm font-medium text-[var(--text)]"
                      >
                        Catatan tambahan (opsional)
                      </label>
                      <span className="text-xs tabular-nums text-[var(--muted)]">
                        {note.length}/{MAX_REPORT_NOTE_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id={noteId}
                      rows={3}
                      maxLength={MAX_REPORT_NOTE_LENGTH}
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value);
                        if (errorMessage) {
                          setErrorMessage(null);
                        }
                      }}
                      placeholder="Jelaskan secara singkat hal yang perlu ditinjau admin..."
                      className="w-full rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2.5 text-base leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                    />
                  </div>

                  <TurnstileWidget
                    theme={theme.preset.isDark ? "dark" : "light"}
                    resetKey={turnstileResetKey}
                    onTokenChange={(tok) => {
                      setTurnstileToken(tok);
                      if (tok && errorMessage) {
                        setErrorMessage(null);
                      }
                    }}
                  />
                </div>

                <footer className="flex flex-col-reverse gap-2.5 border-t border-[var(--border)] px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isSubmitting}
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-busy={isSubmitting}
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                  >
                    {isSubmitting ? "Mengirim..." : "Kirim Laporan"}
                  </button>
                </footer>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
