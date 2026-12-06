"use client";

import Link from "next/link";
import { Check, RefreshCw } from "lucide-react";
import { usePublicConfig } from "@/components/marketing/PublicConfigContext";
import {
  formatActiveDurationLabel,
  PACKAGE_BENEFITS,
} from "@/lib/marketing";
import { formatRupiah } from "@/lib/order-schema";

/**
 * Seksi penawaran Satu Paket dengan harga dinamis dari konfigurasi layanan,
 * skeleton saat memuat, dan fallback ramah tanpa harga permanen hardcoded.
 */
export function LandingPricingSection() {
  const { status, config, reload } = usePublicConfig();
  const hasValidPrice =
    status === "ready" &&
    config !== null &&
    Number.isFinite(config.priceIdr) &&
    config.priceIdr > 0;
  const graceDays =
    config && Number.isFinite(config.graceDays) && config.graceDays >= 0
      ? Math.round(config.graceDays)
      : 30;

  return (
    <section
      id="harga"
      aria-labelledby="harga-heading"
      className="scroll-mt-20 mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-medium text-[var(--primary)]">
          Satu Paket Transparan
        </p>
        <h2
          id="harga-heading"
          className="mt-2 font-serif text-2xl font-semibold text-[var(--text)] sm:text-3xl"
        >
          Sekali bayar untuk satu tautan pribadi
        </h2>
        <p className="mt-3 text-base leading-relaxed text-[var(--muted)]">
          Tanpa tingkatan paket dan tanpa biaya langganan bulanan. Seluruh fitur
          inti sudah termasuk untuk ketiga template.
        </p>
      </div>

      <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="border-b border-[var(--border)] pb-6">
          <p className="text-sm font-semibold text-[var(--text)]">
            Paket Lengkap Temu Waktu Gift
          </p>

          {status === "loading" ? (
            <div
              role="status"
              aria-busy="true"
              className="mt-3 space-y-2.5"
            >
              <span className="sr-only">Memuat harga paket terbaru...</span>
              <div
                aria-hidden="true"
                className="h-10 w-44 rounded-lg bg-[var(--border)]/70 motion-safe:animate-pulse"
              />
              <div
                aria-hidden="true"
                className="h-5 w-72 max-w-full rounded-lg bg-[var(--border)]/50 motion-safe:animate-pulse"
              />
            </div>
          ) : hasValidPrice && config ? (
            <div className="mt-3 space-y-1.5">
              <p className="font-serif text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
                {formatRupiah(config.priceIdr)}
              </p>
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                Sekali bayar per tautan · Masa aktif{" "}
                {formatActiveDurationLabel(config.activeDays)} · Masa tenggang{" "}
                {graceDays} hari
              </p>
            </div>
          ) : (
            <div role="status" className="mt-3 space-y-3">
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                Harga paket terbaru belum sempat dimuat. Ketuk muat ulang atau
                pilih template untuk melihat nominal saat ini.
              </p>
              <button
                type="button"
                onClick={reload}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
              >
                <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Muat Ulang Harga</span>
              </button>
            </div>
          )}
        </div>

        <ul className="mt-6 space-y-3 text-sm leading-relaxed text-[var(--text)] sm:text-base">
          {PACKAGE_BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-3">
              <Check
                className="mt-1 h-4 w-4 shrink-0 text-[var(--primary)]"
                aria-hidden="true"
              />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <Link
            href="/#template"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            Pilih Template Sekarang
          </Link>

          <p className="max-w-xs text-xs leading-relaxed text-[var(--muted)] sm:text-right">
            Pembayaran manual via QRIS atau transfer setelah preview selesai
            diperiksa.
          </p>
        </div>
      </div>
    </section>
  );
}
