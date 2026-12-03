"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Award,
  Cake,
  Feather,
  Heart,
  MailOpen,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { GiftPrimaryButton } from "@/components/gift/GiftPrimitives";
import {
  getGreetingOccasionMeta,
  type GreetingLiteContent,
  type GreetingOccasion,
} from "@/templates/greeting-lite/schema";
import type { SceneProps } from "@/templates/types";

const OCCASION_ICONS: Readonly<Record<GreetingOccasion, LucideIcon>> = {
  ulang_tahun: Cake,
  anniversary: Heart,
  terima_kasih: Sparkles,
  selamat: Award,
  maaf: Feather,
  semangat: Sun,
  custom: MailOpen,
};

/**
 * Scene sampul ringan `greeting-lite` dengan ikon momen, sapaan penerima, dan tombol buka pesan.
 */
export function CoverScene({
  content,
  theme,
  onNext,
}: SceneProps<GreetingLiteContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const occasion = content.scenes.occasion;
  const occasionMeta = getGreetingOccasionMeta(occasion);
  const OccasionIcon = OCCASION_ICONS[occasion];

  const recipientDisplayName =
    content.recipient.nickname.trim() || content.recipient.name.trim();
  const coverTitle =
    content.scenes.cover.title.trim() || occasionMeta.defaultTitle;

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  const motionTransition = shouldReduceMotion
    ? { duration: 0.01 }
    : { duration: theme.motionConfig.durationSec, ease: easeTuple };

  return (
    <section
      aria-labelledby="greeting-cover-heading"
      className="mx-auto flex w-full max-w-md flex-col items-center pt-4 pb-16 text-center"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTransition}
        className="flex w-full flex-col items-center"
      >
        <div
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]"
        >
          <OccasionIcon className="h-6 w-6" />
        </div>

        <p className="mt-5 text-xs font-medium tracking-wider uppercase text-[var(--muted)]">
          {occasionMeta.badge}
        </p>

        <p className="mt-3 text-sm font-medium text-[var(--primary)]">
          {recipientDisplayName ? `Untuk ${recipientDisplayName}` : "Untukmu"}
        </p>

        <h1
          id="greeting-cover-heading"
          className="mt-3 break-words font-serif text-3xl font-semibold leading-tight text-[var(--text)] sm:text-4xl"
        >
          {coverTitle}
        </h1>

        <div className="mt-9 w-full sm:w-auto">
          <GiftPrimaryButton
            type="button"
            onClick={onNext}
            className="w-full sm:w-auto sm:min-w-[180px]"
          >
            Buka Pesan
          </GiftPrimaryButton>
        </div>
      </motion.div>
    </section>
  );
}
