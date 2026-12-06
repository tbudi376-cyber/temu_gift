"use client";

import Link from "next/link";
import { ExternalLink, MessageCircle } from "lucide-react";
import { usePublicConfig } from "@/components/marketing/PublicConfigContext";
import { buildAdminSupportWhatsappUrl } from "@/lib/marketing";

const DEFAULT_SUPPORT_MESSAGE =
  "Halo Admin Temu Waktu Gift, saya ingin bertanya tentang pemesanan gift.";

/**
 * Footer publik dengan identitas brand payung Temu Waktu, tautan demo & layanan,
 * serta kontak WhatsApp admin dinamis dari konfigurasi layanan.
 */
export function SiteFooter() {
  const { status, config } = usePublicConfig();
  const whatsappUrl =
    status === "ready" && config
      ? buildAdminSupportWhatsappUrl(config.adminWa, DEFAULT_SUPPORT_MESSAGE)
      : null;

  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <p className="font-serif text-lg font-semibold text-[var(--text)]">
              Temu Waktu Gift
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-[var(--muted)]">
              Temu Waktu Gift — lini hadiah digital personal di bawah brand
              Temu Waktu.
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-[var(--muted)]">
              Pengalaman hadiah berbasis tautan pribadi tanpa akun untuk dibuka
              dengan nyaman di ponsel dan WhatsApp penerima.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                Template &amp; Demo
              </h2>
              <ul className="space-y-1 text-sm">
                <li>
                  <Link
                    href="/demo/birthday-story"
                    className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Demo Birthday Story
                  </Link>
                </li>
                <li>
                  <Link
                    href="/demo/anniversary"
                    className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Demo Anniversary
                  </Link>
                </li>
                <li>
                  <Link
                    href="/demo/greeting-lite"
                    className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Demo Greeting Lite
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                Layanan
              </h2>
              <ul className="space-y-1 text-sm">
                <li>
                  <Link
                    href="/lacak"
                    className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Lacak Status Order
                  </Link>
                </li>
                <li>
                  <Link
                    href="/syarat"
                    className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Syarat Layanan (Draf)
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privasi"
                    className="inline-flex min-h-[44px] items-center text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Kebijakan Privasi (Draf)
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                Bantuan Admin
              </h2>

              {status === "loading" ? (
                <div
                  role="status"
                  aria-busy="true"
                  className="py-2"
                >
                  <span className="sr-only">
                    Memuat kontak WhatsApp admin...
                  </span>
                  <div
                    aria-hidden="true"
                    className="h-11 w-full rounded-xl bg-[var(--border)]/65 motion-safe:animate-pulse"
                  />
                </div>
              ) : whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto"
                >
                  <MessageCircle
                    className="h-4 w-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <span>Hubungi Admin via WhatsApp</span>
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  Kontak WhatsApp admin tampil setelah konfigurasi layanan aktif
                  dimuat.
                </p>
              )}

              <p className="text-xs leading-relaxed text-[var(--muted)]">
                Sertakan Kode Order bila menanyakan status pembayaran atau
                penghapusan data.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)]">
          <p>
            Temu Waktu Gift · Bagian dari brand Temu Waktu · Lini produk
            terpisah dari layanan Undangan Digital.
          </p>
        </div>
      </div>
    </footer>
  );
}
