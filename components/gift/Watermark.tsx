import { ArrowLeft, Eye, ShieldCheck } from "lucide-react";

export interface WatermarkProps {
  orderCode?: string;
  backToManageHref?: string;
  mode?: "buyer" | "admin";
  status?: string;
  className?: string;
}

const WATERMARK_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const WATERMARK_COLS = [0, 1, 2, 3, 4] as const;
const BUYER_WATERMARK_TEXT = "PREVIEW • BELUM AKTIF • TEMU WAKTU";
const ADMIN_WATERMARK_TEXT = "PREVIEW MODE ADMIN • TEMU WAKTU";

const PREVIEW_STATUS_LABELS: Record<string, string> = {
  draft: "Draf",
  awaiting_payment: "Menunggu Pembayaran",
  in_review: "Sedang Ditinjau Admin",
  active: "Aktif",
  rejected: "Perlu Perbaikan",
  expired: "Kedaluwarsa",
  deleted: "Dihapus",
};

/**
 * Penanda mode Preview berupa banner atas sticky dan lapisan watermark diagonal
 * non-interaktif yang tetap terbaca di kelima preset tema resmi.
 */
export function Watermark({
  orderCode,
  backToManageHref,
  mode = "buyer",
  status,
  className,
}: WatermarkProps) {
  const cleanOrderCode = orderCode?.trim() ?? "";
  const cleanBackHref = backToManageHref?.trim() ?? "";
  const cleanStatus = status?.trim() ?? "";
  const isAdmin = mode === "admin";
  const statusLabel = cleanStatus
    ? (PREVIEW_STATUS_LABELS[cleanStatus] ?? cleanStatus)
    : "";
  const watermarkText = isAdmin ? ADMIN_WATERMARK_TEXT : BUYER_WATERMARK_TEXT;

  return (
    <>
      <aside
        aria-label={isAdmin ? "Penanda preview mode admin" : "Penanda mode preview"}
        className={[
          "sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 pt-[env(safe-area-inset-top)] text-[var(--text)] backdrop-blur-sm",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            {isAdmin ? (
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
            ) : (
              <Eye
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <p className="text-sm font-medium leading-snug text-[var(--text)]">
                {isAdmin
                  ? "Preview Mode Admin"
                  : "Preview — Gift ini belum aktif dan belum dapat dibagikan"}
              </p>
              {cleanOrderCode || (isAdmin && statusLabel) ? (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {cleanOrderCode ? (
                    <>
                      Kode Order:{" "}
                      <span className="font-medium text-[var(--text)]">
                        {cleanOrderCode}
                      </span>
                    </>
                  ) : null}
                  {cleanOrderCode && isAdmin && statusLabel ? " · " : null}
                  {isAdmin && statusLabel ? (
                    <>
                      Status:{" "}
                      <span className="font-medium text-[var(--text)]">
                        {statusLabel}
                      </span>
                    </>
                  ) : null}
                </p>
              ) : null}
            </div>
          </div>

          {cleanBackHref ? (
            <a
              href={cleanBackHref}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isAdmin ? "Edit Order (Mode Admin)" : "Kembali ke Kelola"}
              </span>
            </a>
          ) : null}
        </div>
      </aside>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 select-none overflow-hidden"
      >
        <div className="absolute -inset-[40%] flex -rotate-[24deg] flex-col justify-between gap-16">
          {WATERMARK_ROWS.map((rowIndex) => (
            <div
              key={rowIndex}
              className={[
                "flex items-center justify-around gap-12 whitespace-nowrap",
                rowIndex % 2 === 1 ? "pl-20" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {WATERMARK_COLS.map((colIndex) => (
                <span
                  key={colIndex}
                  className="text-xs font-semibold tracking-[0.22em] text-[var(--text)] opacity-[0.11] sm:text-sm"
                >
                  {watermarkText}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
