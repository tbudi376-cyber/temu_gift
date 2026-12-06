import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";
import { resolveTheme } from "@/lib/themes";

export const metadata: Metadata = {
  title: "Halaman Tidak Ditemukan — Temu Waktu Gift",
  description:
    "Halaman yang Anda cari tidak tersedia atau alamat tautan belum lengkap.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  const theme = resolveTheme({ presetId: "rose", motion: "calm" });

  return (
    <main
      style={{ ...theme.cssVars, colorScheme: "light" } as CSSProperties}
      data-theme={theme.preset.id}
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[var(--bg)] px-5 py-10 text-[var(--text)] selection:bg-[var(--primary)] selection:text-[var(--on-primary)]"
    >
      <section
        aria-labelledby="not-found-title"
        className="w-full max-w-md break-words rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-8"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
        >
          <Compass className="h-5 w-5" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
          404
        </p>
        <h1
          id="not-found-title"
          className="mt-2 font-serif text-2xl font-semibold leading-snug text-[var(--text)]"
        >
          Halaman tidak ditemukan
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--muted)]">
          Maaf, halaman yang kamu cari tidak tersedia. Alamat tautan mungkin
          keliru, belum lengkap, atau sudah melewati masa aktifnya.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Kembali ke Beranda
          </Link>
          <Link
            href="/lacak"
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-5 py-2.5 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Lacak Status Order
          </Link>
        </div>
      </section>
    </main>
  );
}
