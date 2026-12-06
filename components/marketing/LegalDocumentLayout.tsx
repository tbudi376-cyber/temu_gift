import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, FileText } from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { PublicConfigProvider } from "@/components/marketing/PublicConfigContext";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";

export interface LegalDocumentLayoutProps {
  title: string;
  subtitle: string;
  activePath: "/syarat" | "/privasi";
  children: ReactNode;
}

/**
 * Wrapper layout Server Component untuk halaman dokumen legal draf
 * (`/syarat` dan `/privasi`) dengan header, penanda draf, navigasi antar dokumen, dan footer.
 */
export function LegalDocumentLayout({
  title,
  subtitle,
  activePath,
  children,
}: LegalDocumentLayoutProps) {
  return (
    <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
      <PublicConfigProvider>
        <div className="flex min-h-[100dvh] flex-col">
          <SiteHeader />

          <main
            id="konten-utama"
            tabIndex={-1}
            className="mx-auto w-full max-w-3xl flex-1 scroll-mt-20 px-4 py-8 focus:outline-none sm:px-6 sm:py-12"
          >
            <div className="mb-6">
              <Link
                href="/"
                className="-mx-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-1 text-sm font-medium text-[var(--primary)] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </Link>
            </div>

            <header className="space-y-3">
              <h1 className="font-serif text-3xl font-semibold leading-tight text-[var(--text)] sm:text-4xl">
                {title}
              </h1>
              <p className="max-w-[65ch] text-base leading-relaxed text-[var(--muted)]">
                {subtitle}
              </p>
            </header>

            <div
              role="note"
              className="mt-6 flex items-start gap-3 rounded-2xl border border-[var(--primary)]/40 bg-[var(--surface)] px-4 py-3.5 text-sm leading-relaxed text-[var(--text)] sm:px-5"
            >
              <FileText
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-[var(--text)]">
                  Draf — Belum Ditinjau Ahli Hukum
                </p>
                <p className="mt-0.5 text-[var(--muted)]">
                  Kerangka ini disusun dari dokumen produk Temu Waktu Gift
                  (bukan nasihat hukum) dan akan ditinjau lebih lanjut sebelum
                  rilis komersial penuh.
                </p>
              </div>
            </div>

            <nav
              aria-label="Navigasi dokumen legal"
              className="mt-6 flex flex-wrap gap-2.5"
            >
              <Link
                href="/syarat"
                aria-current={activePath === "/syarat" ? "page" : undefined}
                className={[
                  "inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none",
                  activePath === "/syarat"
                    ? "bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                Syarat Layanan (Draf)
              </Link>
              <Link
                href="/privasi"
                aria-current={activePath === "/privasi" ? "page" : undefined}
                className={[
                  "inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none",
                  activePath === "/privasi"
                    ? "bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                Kebijakan Privasi (Draf)
              </Link>
            </nav>

            <article className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-base leading-relaxed text-[var(--text)] break-words sm:p-9">
              <div className="max-w-[65ch] space-y-7">{children}</div>
            </article>
          </main>

          <SiteFooter />
        </div>
      </PublicConfigProvider>
    </ThemeProvider>
  );
}
