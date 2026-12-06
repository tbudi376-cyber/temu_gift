"use client";

import { useEffect, useId, useRef } from "react";
import { ExternalLink, ShieldCheck, X } from "lucide-react";

export interface TermsSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  termsVersion?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dialog aksesibel berisi ringkasan Syarat Layanan & Kebijakan Privasi sesuai PRD Lampiran A.
 */
export function TermsSummaryModal({
  isOpen,
  onClose,
  termsVersion,
}: TermsSummaryModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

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
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => {
          if (el.getAttribute("aria-hidden") === "true") {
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

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2
                id={titleId}
                className="font-serif text-lg font-semibold leading-snug text-[var(--text)] sm:text-xl"
              >
                Ringkasan Syarat Layanan &amp; Privasi
              </h2>
              {termsVersion ? (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Versi ketentuan: {termsVersion}
                </p>
              ) : null}
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup ringkasan syarat dan privasi"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div
          id={descriptionId}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-[var(--text)]"
        >
          <section aria-labelledby={`${titleId}-tos`} className="space-y-2">
            <h3
              id={`${titleId}-tos`}
              className="text-base font-semibold text-[var(--text)]"
            >
              Syarat Layanan
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-[var(--text)]">
              <li>
                Anda menyatakan bahwa seluruh teks, foto, dan tautan musik yang dikirim merupakan milik Anda sendiri atau telah memiliki izin penggunaan yang sah.
              </li>
              <li>
                Dilarang mengunggah konten berisi pelecehan, ancaman, ujaran kebencian, konten dewasa, maupun foto orang lain tanpa izin.
              </li>
              <li>
                Admin berhak meninjau, menolak pengajuan, menangguhkan, atau menghapus gift apabila ditemukan pelanggaran ketentuan.
              </li>
              <li>
                Masa aktif standar gift adalah 1 tahun sejak diaktifkan oleh admin, diikuti masa tenggang 30 hari sebelum data dihapus. Pembayaran yang sudah diproses menjadi gift aktif tidak dapat dikembalikan kecuali terjadi kesalahan layanan dari pihak kami.
              </li>
              <li>
                Penerima atau pihak terkait dapat menghubungi admin untuk melaporkan gift yang melanggar ketentuan agar segera ditinjau.
              </li>
            </ul>
          </section>

          <section aria-labelledby={`${titleId}-privacy`} className="space-y-2">
            <h3
              id={`${titleId}-privacy`}
              className="text-base font-semibold text-[var(--text)]"
            >
              Kebijakan Privasi
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-[var(--text)]">
              <li>
                Kami mengumpulkan nama dan nomor WhatsApp pembeli, isi gift, foto kenangan, bukti pembayaran, serta jumlah pembukaan halaman untuk keperluan penyediaan layanan dan verifikasi order.
              </li>
              <li>
                <strong>Keterbukaan foto:</strong> foto gift disimpan di Google Drive dengan ID file acak yang panjang dan disajikan lewat tautan Drive. Siapa pun yang mengetahui ID file tersebut dapat membuka gambar; bila gift memakai kata sandi, ID foto hanya dikirim setelah kata sandi dibuka dengan benar.
              </li>
              <li>
                <strong>Bukti bayar privat:</strong> gambar bukti pembayaran disimpan terpisah di folder Google Drive yang tidak dibagikan ke publik dan hanya dapat diakses oleh admin.
              </li>
              <li>
                Layanan dijalankan menggunakan hosting halaman statis serta Google Apps Script, Google Sheets, dan Google Drive. Hanya admin yang dapat mengakses data order dan bukti bayar untuk moderasi.
              </li>
              <li>
                Anda berhak menghubungi admin kapan saja untuk meminta penghapusan konten gift dan data pribadi order sebelum masa aktif berakhir.
              </li>
            </ul>
          </section>

          <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--muted)]">
            Catatan: teks di atas merupakan ringkasan draf kerangka Syarat Layanan dan Kebijakan Privasi Temu Waktu Gift (bukan nasihat hukum).
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/syarat"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-xs font-medium text-[var(--primary)] underline underline-offset-4 transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              <span>Baca Draf Syarat Layanan</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
            <a
              href="/privasi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-xs font-medium text-[var(--primary)] underline underline-offset-4 transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
            >
              <span>Baca Draf Kebijakan Privasi</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        <footer className="border-t border-[var(--border)] px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Saya Mengerti
          </button>
        </footer>
      </div>
    </div>
  );
}
