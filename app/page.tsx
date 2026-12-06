import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, Gift } from "lucide-react";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import { LandingPricingSection } from "@/components/marketing/LandingPricingSection";
import { PublicConfigProvider } from "@/components/marketing/PublicConfigContext";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { LANDING_FAQS, LANDING_STEPS } from "@/lib/marketing";
import {
  OG_DEFAULT_IMAGE_HEIGHT,
  OG_DEFAULT_IMAGE_PATH,
  OG_DEFAULT_IMAGE_WIDTH,
} from "@/lib/site-config";
import { getAvailableTemplates } from "@/templates";
import type { TemplateId } from "@/templates/types";

const HOME_TITLE = "Temu Waktu Gift — Hadiah Digital Personal dalam Satu Tautan";
const HOME_DESCRIPTION =
  "Buat hadiah digital personal berbentuk pengalaman cerita interaktif untuk ulang tahun, anniversary, dan ucapan hangat. Tanpa akun, sekali bayar, siap dibuka dari WhatsApp.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Temu Waktu Gift",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [
      {
        url: OG_DEFAULT_IMAGE_PATH,
        width: OG_DEFAULT_IMAGE_WIDTH,
        height: OG_DEFAULT_IMAGE_HEIGHT,
        alt: HOME_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [OG_DEFAULT_IMAGE_PATH],
  },
};

const TEMPLATE_PREVIEW_ASSETS: Record<
  TemplateId,
  { src: string; alt: string }
> = {
  "birthday-story": {
    src: "/demo/birthday-cake.svg",
    alt: "Ilustrasi kue ulang tahun dengan lilin menyala untuk pratinjau template Cerita Ulang Tahun",
  },
  anniversary: {
    src: "/demo/anniversary-hill.svg",
    alt: "Ilustrasi perbukitan senja keemasan dengan bangku kayu untuk pratinjau template Cerita Anniversary",
  },
  "greeting-lite": {
    src: "/demo/greeting-bouquet.svg",
    alt: "Ilustrasi buket bunga berpita hangat untuk pratinjau template Ucapan Ringkas",
  },
};

export default function HomePage() {
  const templates = getAvailableTemplates();

  return (
    <ThemeProvider theme={{ presetId: "rose", motion: "calm" }}>
      <PublicConfigProvider>
        <div className="flex min-h-[100dvh] flex-col">
          <SiteHeader />

          <main id="konten-utama" tabIndex={-1} className="flex-1 scroll-mt-20 focus:outline-none">
            <section
              aria-labelledby="hero-heading"
              className="mx-auto w-full max-w-5xl px-4 pt-8 pb-12 sm:px-6 sm:pt-14 sm:pb-16"
            >
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
                <div className="space-y-5 lg:col-span-7">
                  <p className="inline-flex items-center gap-2 text-sm font-medium text-[var(--primary)]">
                    <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Temu Waktu Gift</span>
                  </p>

                  <h1
                    id="hero-heading"
                    className="font-serif text-[clamp(1.85rem,5vw,2.75rem)] font-semibold leading-[1.2] tracking-tight text-[var(--text)]"
                  >
                    Hadiah digital personal yang dibuka seperti surat di
                    genggaman
                  </h1>

                  <p className="max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
                    Susun cerita ulang tahun, linimasa anniversary, atau ucapan
                    hangat langsung dari ponsel tanpa membuat akun. Setelah
                    aktif, bagikan tautan pribadinya lewat WhatsApp agar
                    penerima langsung menikmati kejutannya.
                  </p>

                  <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                    <Link
                      href="#template"
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                    >
                      Pilih Template
                    </Link>

                    <Link
                      href="/demo/birthday-story"
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-6 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                    >
                      Coba Demo
                    </Link>
                  </div>

                  <p className="text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
                    Tanpa instalasi aplikasi · Bisa dilindungi kata sandi ·
                    Tersedia 5 tema warna
                  </p>
                </div>

                <div className="lg:col-span-5">
                  <figure className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/demo/birthday-cake.svg"
                      alt="Ilustrasi kue ulang tahun dengan tiga lilin menyala dari demo template Cerita Ulang Tahun"
                      width={800}
                      height={600}
                      loading="eager"
                      className="aspect-[4/3] w-full rounded-xl border border-[var(--border)] object-cover"
                    />

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/demo/anniversary-hill.svg"
                        alt="Ilustrasi perbukitan senja keemasan dari demo template Cerita Anniversary"
                        width={800}
                        height={600}
                        loading="eager"
                        className="aspect-[4/3] w-full rounded-xl border border-[var(--border)] object-cover"
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/demo/greeting-bouquet.svg"
                        alt="Ilustrasi buket bunga berpita hangat dari demo template Ucapan Ringkas"
                        width={800}
                        height={600}
                        loading="eager"
                        className="aspect-[4/3] w-full rounded-xl border border-[var(--border)] object-cover"
                      />
                    </div>

                    <figcaption className="mt-3 text-center font-script text-xl text-[var(--primary)]">
                      Contoh ilustrasi demo fiktif untuk tiga template
                    </figcaption>
                  </figure>
                </div>
              </div>
            </section>

            <section
              id="cara-kerja"
              aria-labelledby="cara-kerja-heading"
              className="scroll-mt-20 border-y border-[var(--border)] bg-[var(--surface)]/75 py-12 sm:py-16"
            >
              <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
                <div className="max-w-2xl">
                  <p className="text-sm font-medium text-[var(--primary)]">
                    Cara Kerja
                  </p>
                  <h2
                    id="cara-kerja-heading"
                    className="mt-2 font-serif text-2xl font-semibold text-[var(--text)] sm:text-3xl"
                  >
                    Tiga langkah dari draf sampai siap dibagikan
                  </h2>
                  <p className="mt-2.5 text-base leading-relaxed text-[var(--muted)]">
                    Semua pengisian dilakukan dari browser ponsel tanpa proses
                    registrasi akun.
                  </p>
                </div>

                <ol className="mt-8 grid gap-8 md:grid-cols-3">
                  {LANDING_STEPS.map((step) => (
                    <li
                      key={step.number}
                      className="border-t border-[var(--border)] pt-5"
                    >
                      <span
                        aria-hidden="true"
                        className="font-serif text-2xl font-semibold text-[var(--primary)]"
                      >
                        {step.number}
                      </span>
                      <h3 className="mt-2 text-lg font-semibold text-[var(--text)]">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                        {step.description}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section
              id="template"
              aria-labelledby="template-heading"
              className="scroll-mt-20 mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16"
            >
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[var(--primary)]">
                  Katalog Template
                </p>
                <h2
                  id="template-heading"
                  className="mt-2 font-serif text-2xl font-semibold text-[var(--text)] sm:text-3xl"
                >
                  Pilih alur cerita sesuai momennya
                </h2>
                <p className="mt-2.5 text-base leading-relaxed text-[var(--muted)]">
                  Setiap template dapat dicoba lewat demo interaktif dengan
                  lima pilihan tema warna dan tiga gaya gerak.
                </p>
              </div>

              <div className="mt-8 grid gap-6 lg:grid-cols-3">
                {templates.map((template) => {
                  const preview = TEMPLATE_PREVIEW_ASSETS[template.id];
                  const presentationLabel =
                    template.presentation === "scroll"
                      ? "Cerita bergulir"
                      : "Langkah demi langkah";

                  return (
                    <article
                      key={template.id}
                      className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={preview.src}
                        alt={preview.alt}
                        width={800}
                        height={600}
                        loading="eager"
                        className="aspect-[4/3] w-full rounded-xl border border-[var(--border)] object-cover"
                      />

                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--text)]">
                          {presentationLabel}
                        </span>
                        <span className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--muted)]">
                          Maks. {template.maxPhotos} foto
                        </span>
                      </div>

                      <h3 className="mt-3 font-serif text-xl font-semibold text-[var(--text)]">
                        {template.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                        {template.description}
                      </p>

                      <div className="mt-auto grid grid-cols-1 gap-2.5 pt-6 sm:grid-cols-2">
                        <Link
                          href={`/demo/${template.id}`}
                          className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3 py-2.5 text-center text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                        >
                          Lihat Demo
                        </Link>
                        <Link
                          href={`/pesan/${template.id}`}
                          className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-xl bg-[var(--primary)] px-3 py-2.5 text-center text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                        >
                          Buat Sekarang
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <LandingPricingSection />

            <section
              id="faq"
              aria-labelledby="faq-heading"
              className="scroll-mt-20 border-t border-[var(--border)] py-12 sm:py-16"
            >
              <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
                <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
                  <div className="space-y-3 lg:col-span-4">
                    <p className="text-sm font-medium text-[var(--primary)]">
                      Pertanyaan Umum
                    </p>
                    <h2
                      id="faq-heading"
                      className="font-serif text-2xl font-semibold text-[var(--text)] sm:text-3xl"
                    >
                      Hal yang sering ditanyakan pembeli
                    </h2>
                    <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                      Masih ingin memeriksa perkembangan order yang sudah
                      dikirim?
                    </p>
                    <div className="pt-1">
                      <Link
                        href="/lacak"
                        className="-mx-1 inline-flex min-h-[44px] items-center rounded-lg px-1 text-sm font-medium text-[var(--primary)] underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
                      >
                        Lacak Status Order
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-8">
                    {LANDING_FAQS.map((faq) => (
                      <details
                        key={faq.question}
                        className="group border-b border-[var(--border)] py-1 first:border-t"
                      >
                        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-3.5 text-left text-base font-medium text-[var(--text)] transition-colors hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] [&::-webkit-details-marker]:hidden motion-reduce:transition-none">
                          <span>{faq.question}</span>
                          <ChevronDown
                            className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="pr-6 pb-4 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
                          {faq.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </main>

          <SiteFooter />
        </div>
      </PublicConfigProvider>
    </ThemeProvider>
  );
}
