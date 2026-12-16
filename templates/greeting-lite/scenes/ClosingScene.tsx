"use client";

import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { GiftBrandFooter } from "@/components/gift/GiftPrimitives";
import { KeepsakeCard } from "@/components/gift/KeepsakeCard";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { fireConfetti, resetConfetti } from "@/lib/confetti";
import { playSfx } from "@/lib/sfx";
import {
  getGreetingOccasionMeta,
  type GreetingLiteContent,
} from "@/templates/greeting-lite/schema";
import type { SceneProps } from "@/templates/types";

/**
 * Scene penutup `greeting-lite` menampilkan kartu pos keepsake berstempel pos SVG
 * dan menyesuaikan efek konfeti/suara berdasarkan `occasion`
 * (0 konfeti untuk `maaf`, `terima_kasih`, dan `custom`).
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
      playSfx("celebrate");
      fireConfetti({
        particleCount: 40,
        spread: 58,
        origin: { y: 0.65 },
        colors,
        disableForReducedMotion: true,
      });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      resetConfetti();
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
  const recipientDisplay =
    content.recipient.nickname.trim() || content.recipient.name.trim();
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
      className="gift-stationery-grain mx-auto flex w-full max-w-md flex-col items-center rounded-3xl px-2 pt-4 pb-20 text-center"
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
        <h1 id="greeting-closing-heading" className="sr-only">
          {trimmedClosingText || "Terima kasih sudah membaca"}
        </h1>

        <KeepsakeCard
          variant="postmark"
          badge={occasionMeta.label}
          recipientName={recipientDisplay || undefined}
          headline={trimmedClosingText || "Terima kasih sudah membaca"}
          signature={signatureDisplay || undefined}
        />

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
      </motion.div>
    </section>
  );
}
