"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { motion } from "framer-motion";
import { GiftBrandFooter } from "@/components/gift/GiftPrimitives";
import { KeepsakeCard } from "@/components/gift/KeepsakeCard";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { fireConfetti, resetConfetti } from "@/lib/confetti";
import { playSfx } from "@/lib/sfx";

export interface ClosingSectionProps {
  headline: string;
  date: string;
  message: string;
  senderName: string;
  recipientName: string;
  recipientNickname: string;
  shouldReduceMotion: boolean;
  isNightActive?: boolean;
  onReachClosing?: () => void;
  onRestart?: () => void;
}

/**
 * Bagian penutup cerita scroll `anniversary` menampilkan kartu boarding pass kenangan,
 * melepas lentera malam & konfeti lembut, dan footer Temu Waktu berkontras tinggi.
 */
export function ClosingSection({
  headline,
  date,
  message,
  senderName,
  recipientName,
  recipientNickname,
  shouldReduceMotion,
  isNightActive = false,
  onReachClosing,
  onRestart,
}: ClosingSectionProps) {
  const theme = useGiftTheme();
  const sectionRef = useRef<HTMLElement | null>(null);
  const hasCelebratedRef = useRef(false);
  const onReachClosingRef = useRef(onReachClosing);

  useEffect(() => {
    onReachClosingRef.current = onReachClosing;
  }, [onReachClosing]);

  useEffect(() => {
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
          onReachClosingRef.current?.();
          if (!shouldReduceMotion) {
            fireConfetti({
              particleCount: 48,
              spread: 64,
              origin: { y: 0.7 },
              colors,
              disableForReducedMotion: true,
            });
          }
        }
      },
      { threshold: 0.3 },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
      resetConfetti();
    };
  }, [shouldReduceMotion, theme.tokens.primary, theme.tokens.accent]);

  const trimmedDate = date.trim();
  const trimmedMessage = message.trim();
  const trimmedSender = senderName.trim();
  const recipientDisplay =
    recipientNickname.trim() || recipientName.trim() || "Kamu";

  return (
    <section
      id="anniversary-closing"
      ref={sectionRef}
      aria-labelledby="anniversary-closing-heading"
      className="mx-auto flex w-full max-w-xl scroll-mt-8 flex-col items-center px-5 pt-10 pb-28 text-center"
    >
      <h2 id="anniversary-closing-heading" className="sr-only">
        {headline}
      </h2>

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : {
                duration: theme.motionConfig.durationSec * 0.75,
                ease: [
                  theme.motionConfig.ease[0],
                  theme.motionConfig.ease[1],
                  theme.motionConfig.ease[2],
                  theme.motionConfig.ease[3],
                ],
              }
        }
        className="w-full"
      >
        <KeepsakeCard
          variant="boarding-pass"
          nightSurface={isNightActive}
          headline={headline}
          recipientName={recipientDisplay}
          senderName={trimmedSender || "Aku"}
          date={trimmedDate || undefined}
          message={trimmedMessage || undefined}
        />
      </motion.div>

      <div
        className="w-full"
        style={
          isNightActive
            ? ({
                "--muted": "#D8CFE8",
                "--primary": "#F5D993",
              } as CSSProperties)
            : undefined
        }
      >
        <GiftBrandFooter
          onRestart={
            onRestart
              ? () => {
                  playSfx("tap");
                  onRestart();
                }
              : undefined
          }
        />
      </div>
    </section>
  );
}
