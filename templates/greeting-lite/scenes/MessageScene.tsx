"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  GiftPaperCard,
  GiftPrimaryButton,
} from "@/components/gift/GiftPrimitives";
import { playSfx } from "@/lib/sfx";
import type { MotionStyle } from "@/lib/themes";
import type { GreetingLiteContent } from "@/templates/greeting-lite/schema";
import type { SceneProps } from "@/templates/types";

const CHARS_PER_TICK: Record<MotionStyle, number> = {
  calm: 3,
  playful: 4,
  cinematic: 2,
};

const TICK_INTERVAL_MS: Record<MotionStyle, number> = {
  calm: 28,
  playful: 22,
  cinematic: 34,
};

/**
 * Scene pesan utama `greeting-lite` dalam kartu stationery hangat berbingkai sudut
 * dengan efek ketik bertahap yang menghormati `prefers-reduced-motion`.
 */
export function MessageScene({
  content,
  theme,
  onNext,
}: SceneProps<GreetingLiteContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const fullText = content.scenes.message.text.replace(/\r\n/g, "\n").trim();

  const [typedLength, setTypedLength] = useState(() =>
    fullText.length > 0 ? 1 : 0,
  );
  const [showAll, setShowAll] = useState(false);

  const isFullyRevealed =
    shouldReduceMotion ||
    showAll ||
    fullText.length === 0 ||
    typedLength >= fullText.length;

  useEffect(() => {
    if (
      shouldReduceMotion ||
      showAll ||
      fullText.length === 0 ||
      typedLength >= fullText.length
    ) {
      return;
    }

    const step = CHARS_PER_TICK[theme.motion];
    const intervalMs = TICK_INTERVAL_MS[theme.motion];

    const timer = window.setTimeout(() => {
      setTypedLength((prev) => Math.min(prev + step, fullText.length));
    }, intervalMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [shouldReduceMotion, showAll, fullText.length, typedLength, theme.motion]);

  const visibleText = isFullyRevealed
    ? fullText
    : fullText.slice(0, typedLength);

  const paragraphs = visibleText
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  const recipientDisplayName =
    content.recipient.nickname.trim() || content.recipient.name.trim();

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  return (
    <section
      aria-labelledby="greeting-message-heading"
      className="mx-auto flex w-full max-w-[65ch] flex-col pt-2 pb-16"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { duration: theme.motionConfig.durationSec, ease: easeTuple }
        }
      >
        <GiftPaperCard
          as="article"
          elevation="subtle"
          padding="lg"
          className="gift-stationery-grain relative w-full overflow-hidden"
        >
          {/* Bingkai sudut kartu pos halus */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 h-4 w-4 border-t-2 border-l-2 border-[var(--primary)]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 bottom-3 h-4 w-4 border-r-2 border-b-2 border-[var(--primary)]/35"
          />

          <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <h1
              id="greeting-message-heading"
              className="text-sm font-medium text-[var(--primary)]"
            >
              {recipientDisplayName
                ? `Pesan untuk ${recipientDisplayName}`
                : "Pesan untukmu"}
            </h1>

            {!isFullyRevealed ? (
              <button
                type="button"
                onClick={() => {
                  setShowAll(true);
                  setTypedLength(fullText.length);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl px-3 py-2 text-xs font-medium text-[var(--primary)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Tampilkan semua
              </button>
            ) : null}
          </header>

          <div aria-live="off" className="min-h-[5.5rem] space-y-4">
            {paragraphs.length > 0 ? (
              paragraphs.map((paragraph, index) => (
                <p
                  key={`greeting-msg-p-${index}`}
                  className={
                    index === 0
                      ? "whitespace-pre-line break-words font-serif text-lg leading-relaxed text-[var(--text)] sm:text-[19px]"
                      : "whitespace-pre-line break-words text-base leading-relaxed text-[var(--text)] sm:text-[17px]"
                  }
                >
                  {paragraph}
                </p>
              ))
            ) : (
              <p className="text-sm text-[var(--muted)]">Menulis pesan...</p>
            )}
          </div>
        </GiftPaperCard>
      </motion.div>

      <div className="mt-7 flex justify-center sm:justify-start">
        <GiftPrimaryButton
          type="button"
          onClick={() => {
            playSfx("tap");
            onNext();
          }}
          className="w-full sm:w-auto sm:min-w-[180px]"
        >
          Lanjut
        </GiftPrimaryButton>
      </div>
    </section>
  );
}
