import Link from "next/link";
import { ArrowRight, Gift, Lock, Palette, Sparkles } from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";

export default function HomePage() {
  return (
    <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col justify-center px-5 py-12 sm:px-8">
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[var(--primary)]">
            <Gift className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Temu Waktu Gift</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-serif text-3xl font-semibold leading-tight text-[var(--text)] sm:text-4xl">
              Hadiah digital personal dalam satu tautan
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--muted)]">
              Rangkaian sapaan pembuka, kuis kenangan, surat pribadi, dan
              bingkai polaroid penutup yang dirancang hangat serta nyaman
              dibuka langsung dari layar ponsel.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/demo/birthday-story"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <span>Lihat Demo Birthday Story</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section
          aria-label="Sorotan pengalaman gift"
          className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <ul className="divide-y divide-[var(--border)]">
            <li className="flex items-start gap-3.5 pb-4">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
              >
                <Palette className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  5 Preset Tema &amp; 3 Gaya Gerak
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  Coba langsung tampilan Rose, Midnight Gold, Sage, Sunset,
                  hingga Ocean di halaman demo interaktif.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5 py-4">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  Alur Cerita Satu Momen Sekali Buka
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  Dimulai dari sapaan pembuka, kuis ringan, surat pribadi,
                  hingga penutup polaroid lengkap dengan pemutar musik latar.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5 pt-4">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
              >
                <Lock className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  Opsi Layar Kunci Bersandi
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  Halaman hadiah dapat dilindungi kata sandi dan petunjuk
                  khusus sebelum dibuka oleh penerima.
                </p>
              </div>
            </li>
          </ul>
        </section>

        <footer className="mt-8 text-xs text-[var(--muted)]">
          Temu Waktu Gift — Pemutar Gift &amp; Demo Template Fase 1.
        </footer>
      </main>
    </ThemeProvider>
  );
}
