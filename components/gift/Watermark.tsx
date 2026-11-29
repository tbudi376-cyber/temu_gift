import Link from "next/link";
import { ArrowLeft, Eye } from "lucide-react";

export interface WatermarkProps {
  orderCode?: string;
  backToManageHref?: string;
  className?: string;
}

const WATERMARK_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const WATERMARK_COLS = [0, 1, 2, 3, 4] as const;
const WATERMARK_TEXT = "PREVIEW • BELUM AKTIF • TEMU WAKTU";

/**
 * Penanda mode Preview berupa banner atas sticky dan lapisan watermark diagonal
 * non-interaktif yang tetap terbaca di kelima preset tema resmi.
 */
export function Watermark({
  orderCode,
  backToManageHref,
  className,
}: WatermarkProps) {
  const cleanOrderCode = orderCode?.trim() ?? "";
  const cleanBackHref = backToManageHref?.trim() ?? "";

  return (
    <>
      <aside
        aria-label="Penanda mode preview"
        className={[
          "sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 pt-[env(safe-area-inset-top)] text-[var(--text)] backdrop-blur-sm",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Eye
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium leading-snug text-[var(--text)]">
                Preview — Gift ini belum aktif dan belum dapat dibagikan
              </p>
              {cleanOrderCode ? (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Kode Order: <span className="font-medium">{cleanOrderCode}</span>
                </p>
              ) : null}
            </div>
          </div>

          {cleanBackHref ? (
            <Link
              href={cleanBackHref}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Kelola</span>
            </Link>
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
                  {WATERMARK_TEXT}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
