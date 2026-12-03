import Link from "next/link";
import { ArrowRight, Gift, Lock, MailOpen, Palette, Search } from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { getAvailableTemplates } from "@/templates";

export default function HomePage() {
  const templates = getAvailableTemplates();

  return (
    <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col justify-center px-5 py-12 sm:px-8">
        <section className="space-y-6">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-[var(--primary)]">
            <Gift className="h-4 w-4" aria-hidden="true" />
            <span>Temu Waktu Gift</span>
          </p>

          <div className="space-y-3">
            <h1 className="font-serif text-3xl font-semibold leading-tight text-[var(--text)] sm:text-4xl">
              Hadiah digital personal dalam satu tautan
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--muted)]">
              Pilih template pengalaman gift yang paling pas—mulai dari cerita
              ulang tahun berkuis, linimasa anniversary bergulir, hingga ucapan
              ringkas yang hangat di layar ponsel.
            </p>
          </div>

          <section aria-label="Pilihan template gift" className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
              Pilihan Template ({templates.length})
            </h2>

            <ul className="space-y-3">
              {templates.map((template) => (
                <li
                  key={template.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-serif text-lg font-semibold text-[var(--text)]">
                      {template.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--muted)]">
                      {template.description}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
                    <Link
                      href={`/demo/${template.id}`}
                      className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                    >
                      <span>Lihat Demo</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <Link
                      href={`/pesan/${template.id}`}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                    >
                      Pesan
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div>
            <Link
              href="/lacak"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--primary)] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Lacak Status Order</span>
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
                <MailOpen className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[var(--text)]">
                  Alur Cerita Satu Momen Sekali Buka
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                  Tersedia mode langkah demi langkah maupun cerita gulir
                  berurutan, lengkap dengan pemutar musik latar opsional.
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
          Temu Waktu Gift, hadiah digital personal dalam satu tautan.
        </footer>
      </main>
    </ThemeProvider>
  );
}
