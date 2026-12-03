"use client";

import { useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import { GiftBrandFooter } from "@/components/gift/GiftPrimitives";
import { useGiftTheme } from "@/components/gift/ThemeProvider";

export interface ClosingSectionProps {
  headline: string;
  date: string;
  message: string;
  senderName: string;
  shouldReduceMotion: boolean;
  onRestart?: () => void;
}

/**
 * Bagian penutup cerita scroll dengan tanggal kenangan, pesan singkat,
 * konfeti lembut sekali saat terlihat di layar, dan footer Temu Waktu.
 */
export function ClosingSection({
  headline,
  date,
  message,
  senderName,
  shouldReduceMotion,
  onRestart,
}: ClosingSectionProps) {
  const theme = useGiftTheme();
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasCelebratedRef = useRef(false);

  useEffect(() => {
    if (shouldReduceMotion || typeof window === "undefined") {
      return;
    }

    const target = sectionRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const colors = [theme.tokens.primary, theme.tokens.accent];
    const observer = new IntersectionObserver(
      (entries) => {
        if (hasCelebratedRef.current) {
          return;
        }
        if (entries.some((entry) => entry.isIntersecting)) {
          hasCelebratedRef.current = true;
          observer.disconnect();
          try {
            void confetti({
              particleCount: 48,
              spread: 64,
              origin: { y: 0.7 },
              colors,
              disableForReducedMotion: true,
            });
          } catch {
            // Abaikan bila canvas tidak tersedia
          }
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
      try {
        confetti.reset();
      } catch {
        // Abaikan bila canvas tidak tersedia
      }
    };
  }, [shouldReduceMotion, theme.tokens.primary, theme.tokens.accent]);

  const trimmedDate = date.trim();
  const trimmedMessage = message.trim();
  const trimmedSender = senderName.trim();

  return (
    <section
      ref={sectionRef}
      aria-labelledby="anniversary-closing-heading"
      className="mx-auto flex w-full max-w-xl flex-col items-center px-5 pt-10 pb-24 text-center"
    >
      {trimmedDate ? (
        <p
          data-anniv-reveal=""
          className="text-xs font-medium tracking-wider uppercase text-[var(--primary)]"
        >
          {trimmedDate}
        </p>
      ) : null}

      <h2
        id="anniversary-closing-heading"
        data-anniv-reveal=""
        className="mt-3 max-w-lg break-words font-serif text-[clamp(1.75rem,5vw,2.25rem)] font-semibold leading-tight text-[var(--text)]"
      >
        {headline}
      </h2>

      {trimmedMessage ? (
        <p
          data-anniv-reveal=""
          className="mt-4 max-w-md break-words text-base leading-relaxed text-[var(--muted)] sm:text-[17px]"
        >
          {trimmedMessage}
        </p>
      ) : null}

      {trimmedSender ? (
        <p
          data-anniv-reveal=""
          className="mt-5 break-words font-script text-2xl leading-snug text-[var(--primary)] sm:text-[28px]"
        >
          {trimmedSender}
        </p>
      ) : null}

      <GiftBrandFooter onRestart={onRestart} />
    </section>
  );
}
