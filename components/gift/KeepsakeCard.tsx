"use client";

import { Heart, Plane, Sparkles } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";

export type KeepsakeCardVariant = "ticket" | "boarding-pass" | "postmark";

export interface KeepsakeCardProps {
  variant: KeepsakeCardVariant;
  headline: string;
  recipientName?: string;
  senderName?: string;
  date?: string;
  message?: string;
  badge?: string;
  signature?: string;
  nightSurface?: boolean;
  className?: string;
}

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2] as const;

/**
 * Kartu kenangan penutup siap-tangkapan-layar HP dalam 3 varian:
 * `ticket` (birthday-story), `boarding-pass` (anniversary), dan `postmark` (greeting-lite).
 */
export function KeepsakeCard({
  variant,
  headline,
  recipientName,
  senderName,
  date,
  message,
  badge,
  signature,
  nightSurface = false,
  className,
}: KeepsakeCardProps) {
  const theme = useGiftTheme();

  const trimmedRecipient = recipientName?.trim();
  const trimmedSender = senderName?.trim();
  const trimmedDate = date?.trim();
  const trimmedMessage = message?.trim();
  const trimmedBadge = badge?.trim();
  const trimmedSignature = signature?.trim();

  const notchBg = nightSurface ? "#1B1830" : "var(--bg)";

  if (variant === "ticket") {
    return (
      <article
        aria-label="Tiket kenangan perayaan"
        className={[
          "mx-auto w-full max-w-[380px] overflow-hidden rounded-2xl border-2 bg-[var(--surface)] text-left text-[var(--text)]",
          theme.preset.isDark
            ? "border-[var(--primary)] ring-1 ring-[var(--border)]"
            : "border-[var(--text)]/80 shadow-[0_6px_0_rgba(0,0,0,0.12)]",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="flex items-center justify-between gap-2 bg-[var(--primary)] px-5 py-3 text-[var(--on-primary)]">
          <span className="font-playful text-xs font-semibold tracking-wider uppercase">
            {trimmedBadge || "TIKET PERAYAAN"}
          </span>
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        </div>

        <div className="px-5 pt-5 pb-4">
          <h2 className="break-words font-playful text-xl font-semibold leading-snug text-[var(--text)] sm:text-2xl">
            {headline}
          </h2>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            {trimmedRecipient ? (
              <div>
                <dt className="text-xs text-[var(--muted)]">Untuk</dt>
                <dd className="mt-0.5 truncate font-semibold text-[var(--text)]">
                  {trimmedRecipient}
                </dd>
              </div>
            ) : null}
            {trimmedSender ? (
              <div>
                <dt className="text-xs text-[var(--muted)]">Dari</dt>
                <dd className="mt-0.5 truncate font-semibold text-[var(--text)]">
                  {trimmedSender}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        {/* Garis sobekan tiket */}
        <div className="relative flex items-center px-5 py-1" aria-hidden="true">
          <span
            className="absolute -left-3 h-6 w-6 rounded-full border border-[var(--border)]"
            style={{ backgroundColor: notchBg }}
          />
          <div className="w-full border-t-2 border-dashed border-[var(--border)]" />
          <span
            className="absolute -right-3 h-6 w-6 rounded-full border border-[var(--border)]"
            style={{ backgroundColor: notchBg }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-xs font-medium text-[var(--muted)]">
              Momen Tersimpan
            </p>
            <p className="font-script text-xl leading-snug text-[var(--primary)]">
              {trimmedSignature || "Selamat merayakan hari spesial!"}
            </p>
          </div>
          <svg
            width="46"
            height="46"
            viewBox="0 0 46 46"
            aria-hidden="true"
            className="shrink-0 text-[var(--primary)]"
          >
            <circle
              cx="23"
              cy="23"
              r="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeDasharray="3 2"
            />
            <circle
              cx="23"
              cy="23"
              r="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            <text
              x="23"
              y="26"
              textAnchor="middle"
              fill="currentColor"
              fontSize="7"
              fontWeight="700"
            >
              SPESIAL
            </text>
          </svg>
        </div>
      </article>
    );
  }

  if (variant === "boarding-pass") {
    const surfaceStyle = nightSurface
      ? "border-[#E7C47A]/40 bg-[#211C38] text-[#FFF5E4] shadow-xl shadow-black/45"
      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-md";
    const mutedColorClass = nightSurface
      ? "text-[#D8CFE8]"
      : "text-[var(--muted)]";

    return (
      <article
        aria-label="Boarding pass kenangan"
        className={[
          "mx-auto w-full max-w-[380px] overflow-hidden rounded-2xl border text-left",
          surfaceStyle,
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="flex items-center justify-between gap-2 bg-[var(--primary)] px-5 py-3 text-[var(--on-primary)]">
          <span className="text-xs font-semibold tracking-widest uppercase">
            {trimmedBadge || "BOARDING PASS KENANGAN"}
          </span>
          <Plane className="h-4 w-4 shrink-0" aria-hidden="true" />
        </div>

        <div className="px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className={["text-xs", mutedColorClass].join(" ")}>Penerima</p>
              <p className="truncate font-serif text-lg font-semibold">
                {trimmedRecipient || "Kamu"}
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex flex-1 items-center gap-1.5 px-2"
            >
              <span className="h-px flex-1 border-t border-dashed border-current opacity-45" />
              <Heart
                className={[
                  "h-3.5 w-3.5 shrink-0",
                  nightSurface ? "text-[#F5D993]" : "text-[var(--primary)]",
                ].join(" ")}
              />
              <span className="h-px flex-1 border-t border-dashed border-current opacity-45" />
            </div>

            <div className="min-w-0 text-right">
              <p className={["text-xs", mutedColorClass].join(" ")}>Pengirim</p>
              <p className="truncate font-serif text-lg font-semibold">
                {trimmedSender || "Aku"}
              </p>
            </div>
          </div>

          {trimmedDate ? (
            <p
              className={[
                "mt-3 inline-flex rounded-full border px-3 py-0.5 text-xs font-medium",
                nightSurface
                  ? "border-[#E7C47A]/35 bg-[#2A2444] text-[#F5D993]"
                  : "border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]",
              ].join(" ")}
            >
              {trimmedDate}
            </p>
          ) : null}

          <h2 className="mt-3 break-words font-serif text-xl font-semibold leading-snug">
            {headline}
          </h2>

          {trimmedMessage ? (
            <p
              className={[
                "mt-2 break-words text-sm leading-relaxed",
                mutedColorClass,
              ].join(" ")}
            >
              {trimmedMessage}
            </p>
          ) : null}
        </div>

        <div className="relative flex items-center px-5 py-1" aria-hidden="true">
          <span
            className="absolute -left-3 h-6 w-6 rounded-full"
            style={{ backgroundColor: notchBg }}
          />
          <div
            className={[
              "w-full border-t border-dashed",
              nightSurface ? "border-[#E7C47A]/35" : "border-[var(--border)]",
            ].join(" ")}
          />
          <span
            className="absolute -right-3 h-6 w-6 rounded-full"
            style={{ backgroundColor: notchBg }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <svg
            width="130"
            height="28"
            viewBox="0 0 130 28"
            aria-hidden="true"
            className="opacity-75"
          >
            {BARCODE_WIDTHS.map((w, idx) => {
              const x = BARCODE_WIDTHS.slice(0, idx).reduce(
                (sum, cur) => sum + cur * 2 + 2,
                0,
              );
              return (
                <rect
                  key={`bar-${idx}`}
                  x={x}
                  y={2}
                  width={w * 2}
                  height={24}
                  rx={0.5}
                  fill="currentColor"
                />
              );
            })}
          </svg>
          <span
            className={[
              "text-xs font-medium tracking-wider uppercase",
              mutedColorClass,
            ].join(" ")}
          >
            KENANGAN
          </span>
        </div>
      </article>
    );
  }

  // Varian `postmark` (`greeting-lite`)
  return (
    <article
      aria-label="Kartu pos kenangan"
      className={[
        "mx-auto w-full max-w-[380px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-left text-[var(--text)]",
        theme.preset.isDark ? "ring-1 ring-[var(--border)]" : "shadow-md",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wider uppercase text-[var(--primary)]">
            {trimmedBadge || "Kartu Ucapan"}
          </p>
          {trimmedRecipient ? (
            <p className="mt-1 text-xs text-[var(--muted)]">
              Untuk {trimmedRecipient}
            </p>
          ) : null}
        </div>

        {/* Cap stempel pos SVG */}
        <svg
          width="54"
          height="54"
          viewBox="0 0 54 54"
          aria-hidden="true"
          className="shrink-0 text-[var(--primary)] opacity-85"
        >
          <circle
            cx="27"
            cy="27"
            r="23"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />
          <circle
            cx="27"
            cy="27"
            r="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
          <line x1="6" y1="27" x2="48" y2="27" stroke="currentColor" strokeWidth="0.9" />
          <text
            x="27"
            y="24"
            textAnchor="middle"
            fill="currentColor"
            fontSize="6.5"
            fontWeight="700"
          >
            TEMU
          </text>
          <text
            x="27"
            y="35"
            textAnchor="middle"
            fill="currentColor"
            fontSize="6"
            fontWeight="600"
          >
            WAKTU
          </text>
        </svg>
      </div>

      <h2 className="mt-5 break-words font-serif text-xl font-semibold leading-snug text-[var(--text)] sm:text-2xl">
        {headline}
      </h2>

      {trimmedMessage ? (
        <p className="mt-3 break-words text-sm leading-relaxed text-[var(--muted)]">
          {trimmedMessage}
        </p>
      ) : null}

      {trimmedSignature ? (
        <p className="mt-5 break-words font-script text-2xl leading-snug text-[var(--primary)] sm:text-[28px]">
          {trimmedSignature}
        </p>
      ) : null}
    </article>
  );
}
