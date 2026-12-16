"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Heart, Mail, Sparkles } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { playSfx, triggerHaptic } from "@/lib/sfx";

export type WaxSealEnvelopeVariant = "playful" | "romantic" | "stationery";

export interface WaxSealEnvelopeProps {
  variant: WaxSealEnvelopeVariant;
  recipientLabel?: string;
  title?: string;
  badge?: string;
  sealLabel?: string;
  actionHint?: string;
  sealIcon?: ReactNode;
  isOpen?: boolean;
  onOpen?: () => void;
  onOpened?: () => void;
  nightSurface?: boolean;
  className?: string;
}

/**
 * Amplop kertas lipat 3D dengan segel interaktif dalam 3 varian gaya.
 * Mendukung keyboard (Enter/Space), memicu callback sinkron untuk autoplay musik,
 * dan langsung terbuka tanpa animasi panjang saat `prefers-reduced-motion` aktif.
 */
export function WaxSealEnvelope({
  variant,
  recipientLabel,
  title,
  badge,
  sealLabel = "Buka Amplop",
  actionHint = "Ketuk segel untuk membuka",
  sealIcon,
  isOpen: controlledOpen,
  onOpen,
  onOpened,
  nightSurface = false,
  className,
}: WaxSealEnvelopeProps) {
  const theme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [internalOpen, setInternalOpen] = useState(false);
  const openedTimerRef = useRef<number | null>(null);
  const onOpenedRef = useRef(onOpened);
  useEffect(() => {
    onOpenedRef.current = onOpened;
  }, [onOpened]);

  const opened = controlledOpen ?? internalOpen;

  useEffect(() => {
    return () => {
      if (openedTimerRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(openedTimerRef.current);
      }
    };
  }, []);

  const handleOpen = () => {
    if (opened) {
      return;
    }
    setInternalOpen(true);
    playSfx("envelopeOpen");
    triggerHaptic(20);
    onOpen?.();

    const delayMs = shouldReduceMotion ? 30 : 540;
    if (typeof window !== "undefined") {
      openedTimerRef.current = window.setTimeout(() => {
        onOpenedRef.current?.();
      }, delayMs);
    } else {
      onOpenedRef.current?.();
    }
  };

  const trimmedRecipient = recipientLabel?.trim();
  const trimmedTitle = title?.trim();
  const trimmedBadge = badge?.trim();

  const cardSurfaceClass = nightSurface
    ? "border-[#E7C47A]/40 bg-[#1B1830] text-[#FFF5E4] shadow-xl shadow-black/50"
    : variant === "playful"
      ? theme.preset.isDark
        ? "border-2 border-[var(--primary)] bg-[var(--surface)] text-[var(--text)] ring-2 ring-[var(--primary)]/20"
        : "border-2 border-[var(--text)]/80 bg-[var(--surface)] text-[var(--text)] shadow-[0_8px_0_rgba(0,0,0,0.12)]"
      : theme.preset.isDark
        ? "border border-[var(--muted)]/45 bg-[var(--surface)] text-[var(--text)] ring-1 ring-[var(--border)]"
        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-md";

  const flapBgClass = nightSurface
    ? "bg-[#252042] border-[#E7C47A]/35"
    : variant === "playful"
      ? "bg-[var(--bg)] border-[var(--text)]/70"
      : "bg-[var(--bg)] border-[var(--border)]";

  const letterBgClass = nightSurface
    ? "bg-[#2C264A] border-[#E7C47A]/30 text-[#FFF5E4]"
    : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)]";

  const headingFontClass =
    variant === "playful" ? "font-playful" : "font-serif";

  const defaultIcon =
    variant === "romantic" ? (
      <Heart className="h-6 w-6 fill-current" aria-hidden="true" />
    ) : variant === "playful" ? (
      <Sparkles className="h-6 w-6" aria-hidden="true" />
    ) : (
      <Mail className="h-6 w-6" aria-hidden="true" />
    );

  return (
    <div
      className={[
        "mx-auto flex w-full max-w-md flex-col items-center text-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        className={[
          "relative w-full overflow-hidden rounded-3xl px-5 pt-7 pb-7 sm:px-7 sm:pt-8 sm:pb-8",
          cardSurfaceClass,
        ].join(" ")}
      >
        {/* Flap atas 3D */}
        <div
          className="pointer-events-none relative mx-auto mb-5 h-24 w-full max-w-[320px]"
          style={{ perspective: "900px" }}
        >
          {/* Lembar surat mengintip saat terbuka */}
          <div
            aria-hidden="true"
            className={[
              "absolute inset-x-4 bottom-2 h-16 rounded-t-xl border px-3 pt-2.5 text-left transition-transform duration-500 ease-out motion-reduce:transition-none",
              letterBgClass,
              opened ? "-translate-y-4 opacity-100" : "translate-y-2 opacity-80",
            ].join(" ")}
          >
            <span className="block h-1.5 w-16 rounded-full bg-[var(--primary)]/40" />
            <span className="mt-2 block h-1.5 w-28 rounded-full bg-[var(--muted)]/30" />
          </div>

          {/* Badan saku amplop */}
          <div
            aria-hidden="true"
            className={[
              "absolute inset-x-0 bottom-0 h-16 rounded-b-2xl border-x border-b",
              flapBgClass,
            ].join(" ")}
          >
            <svg
              viewBox="0 0 320 64"
              className="h-full w-full opacity-55"
              preserveAspectRatio="none"
            >
              <path
                d="M0 0 L160 44 L320 0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className={
                  nightSurface ? "text-[#E7C47A]" : "text-[var(--muted)]"
                }
              />
            </svg>
          </div>

          {/* Flap penutup yang berputar 3D */}
          <div
            aria-hidden="true"
            className={[
              "absolute inset-x-0 top-0 h-14 origin-top rounded-t-2xl border transition-transform duration-500 ease-out motion-reduce:transition-none",
              flapBgClass,
            ].join(" ")}
            style={{
              transform: opened ? "rotateX(-165deg)" : "rotateX(0deg)",
              backfaceVisibility: "hidden",
            }}
          >
            <svg
              viewBox="0 0 320 56"
              className="h-full w-full opacity-60"
              preserveAspectRatio="none"
            >
              <path
                d="M0 0 L160 52 L320 0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                className={
                  nightSurface ? "text-[#E7C47A]" : "text-[var(--primary)]"
                }
              />
            </svg>
          </div>

          {/* Tombol segel utama di tengah lipatan */}
          <button
            type="button"
            onClick={handleOpen}
            disabled={opened}
            aria-label={sealLabel}
            className={[
              "pointer-events-auto absolute left-1/2 bottom-2 z-10 flex h-[60px] w-[60px] -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--on-primary)]/40 bg-[var(--primary)] text-[var(--on-primary)] shadow-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-80 motion-reduce:transition-none",
              nightSurface
                ? "focus-visible:outline-[#F5D993]"
                : "focus-visible:outline-[var(--primary)]",
              !opened && !shouldReduceMotion ? "animate-gift-seal-pulse" : "",
              opened ? "scale-90 opacity-60" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {sealIcon ?? defaultIcon}
          </button>
        </div>

        {trimmedBadge ? (
          <span
            className={[
              "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold tracking-wide",
              nightSurface
                ? "border-[#E7C47A]/40 bg-[#2A2444] text-[#F5D993]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]",
            ].join(" ")}
          >
            {trimmedBadge}
          </span>
        ) : null}

        {trimmedRecipient ? (
          <p
            className={[
              "mt-3 text-sm font-medium",
              nightSurface ? "text-[#F5D993]" : "text-[var(--primary)]",
            ].join(" ")}
          >
            {trimmedRecipient}
          </p>
        ) : null}

        {trimmedTitle ? (
          <h1
            className={[
              "mt-2 break-words text-2xl font-semibold leading-snug sm:text-3xl",
              headingFontClass,
              nightSurface ? "text-[#FFF5E4]" : "text-[var(--text)]",
            ].join(" ")}
          >
            {trimmedTitle}
          </h1>
        ) : null}

        <p
          className={[
            "mt-2 text-sm leading-relaxed",
            nightSurface ? "text-[#D8CFE8]" : "text-[var(--muted)]",
          ].join(" ")}
        >
          {actionHint}
        </p>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={handleOpen}
            disabled={opened}
            className={[
              "inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-base font-medium text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-70 sm:w-auto sm:min-w-[200px]",
              nightSurface
                ? "focus-visible:outline-[#F5D993]"
                : "focus-visible:outline-[var(--primary)]",
              variant === "playful"
                ? "gift-chunky-btn font-playful"
                : "transition-opacity hover:opacity-95",
            ].join(" ")}
          >
            <span>{opened ? "Membuka..." : sealLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
