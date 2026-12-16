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
import { requestStartGiftMusic } from "@/components/gift/MusicPlayer";
import { WaxSealEnvelope } from "@/components/gift/WaxSealEnvelope";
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
 * Scene sampul `greeting-lite` bergaya amplop stationery hangat dengan segel momen
 * yang memicu pemutaran musik latar secara sinkron lalu membuka kartu pesan.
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
      aria-label="Sampul kartu ucapan"
      className="gift-stationery-grain mx-auto flex w-full max-w-md flex-col items-center rounded-3xl px-2 pt-3 pb-16 text-center"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={motionTransition}
        className="w-full"
      >
        <WaxSealEnvelope
          variant="stationery"
          badge={occasionMeta.badge}
          sealIcon={<OccasionIcon className="h-6 w-6" aria-hidden="true" />}
          recipientLabel={
            recipientDisplayName ? `Untuk ${recipientDisplayName}` : "Untukmu"
          }
          title={coverTitle}
          sealLabel="Buka Pesan"
          actionHint="Ketuk segel kartu ucapan untuk membuka pesan"
          onOpen={() => {
            requestStartGiftMusic();
          }}
          onOpened={() => {
            onNext();
          }}
        />
      </motion.div>
    </section>
  );
}
