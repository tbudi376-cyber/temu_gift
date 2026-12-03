"use client";

import { useEffect } from "react";
import confetti from "canvas-confetti";
import { motion, useReducedMotion } from "framer-motion";
import { GiftBrandFooter } from "@/components/gift/GiftPrimitives";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import {
  getGreetingOccasionMeta,
  type GreetingLiteContent,
} from "@/templates/greeting-lite/schema";
import type { SceneProps } from "@/templates/types";

/**
 * Scene penutup `greeting-lite` yang menyesuaikan efek konfeti berdasarkan `occasion`
 * (tanpa konfeti untuk momen seperti `maaf` atau saat `prefers-reduced-motion` aktif).
 */
export function ClosingScene({
  content,
  theme,
  onRestart,
}: SceneProps<GreetingLiteContent>) {
  const giftTheme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const occasionMeta = getGreetingOccasionMeta(content.scenes.occasion);
  const allowConfetti = occasionMeta.allowConfetti;

  useEffect(() => {
    if (!allowConfetti || shouldReduceMotion || typeof window === "undefined") {
      return;
    }

    let cancelled = false;
    const colors = [giftTheme.tokens.primary, giftTheme.tokens.accent];

    const timer = window.setTimeout(() => {
      if (cancelled) {
        return;
      }
      try {
        void confetti({
          particleCount: 40,
          spread: 58,
          origin: { y: 0.65 },
          colors,
          disableForReducedMotion: true,
        });
      } catch {
        // Abaikan bila canvas tidak tersedia di lingkungan uji
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      try {
        confetti.reset();
      } catch {
        // Abaikan bila canvas tidak tersedia
      }
    };
  }, [
    allowConfetti,
    shouldReduceMotion,
    giftTheme.tokens.primary,
    giftTheme.tokens.accent,
  ]);

  const trimmedClosingText = content.scenes.closing.text.trim();
  const trimmedSignature = content.scenes.closing.signature.trim();
  const trimmedSender = content.sender.name.trim();
  const signatureDisplay =
    trimmedSignature || (trimmedSender ? `Dari ${trimmedSender}` : "");

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  const fadeTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { duration: theme.motionConfig.durationSec, ease: easeTuple };

  return (
    <section
      aria-labelledby="greeting-closing-heading"
      className="mx-auto flex w-full max-w-md flex-col items-center pt-4 pb-20 text-center"
    >
      <motion.div
        initial={
          shouldReduceMotion
            ? false
            : allowConfetti
              ? { opacity: 0, y: 8 }
              : { opacity: 0 }
        }
        animate={{ opacity: 1, y: 0 }}
        transition={fadeTransition}
        className="flex w-full flex-col items-center"
      >
        <h1
          id="greeting-closing-heading"
          className="max-w-md break-words font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl"
        >
          {trimmedClosingText || "Terima kasih sudah membaca"}
        </h1>

        {signatureDisplay ? (
          <p className="mt-6 break-words font-script text-2xl leading-snug text-[var(--primary)] sm:text-[28px]">
            {signatureDisplay}
          </p>
        ) : null}

        <GiftBrandFooter onRestart={onRestart} />
      </motion.div>
    </section>
  );
}
