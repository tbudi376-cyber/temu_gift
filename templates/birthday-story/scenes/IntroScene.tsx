"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

/**
 * Scene pembuka yang menampilkan sapaan penerima dan baris pembuka secara bertahap.
 */
export function IntroScene({
  content,
  theme,
  onNext,
}: SceneProps<BirthdayStoryContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const lines = content.scenes.intro.lines;
  const recipientDisplayName =
    content.recipient.nickname.trim() || content.recipient.name.trim();
  const firstNonEmptyIndex = lines.findIndex((line) => line.trim().length > 0);
  const primaryLineIndex = firstNonEmptyIndex >= 0 ? firstNonEmptyIndex : 0;

  const [revealedCount, setRevealedCount] = useState(() =>
    Math.min(lines.length, primaryLineIndex + 1),
  );

  const effectiveVisibleCount = shouldReduceMotion
    ? lines.length
    : Math.min(revealedCount, lines.length);
  const allRevealed = effectiveVisibleCount >= lines.length;

  useEffect(() => {
    if (shouldReduceMotion || revealedCount >= lines.length) {
      return;
    }

    const currentLine = lines[revealedCount - 1] ?? "";
    const baseMs =
      theme.motion === "playful"
        ? 520
        : theme.motion === "cinematic"
          ? 820
          : 660;
    const delayMs = currentLine.trim().length === 0 ? 320 : baseMs;

    const timer = window.setTimeout(() => {
      setRevealedCount((prev) => Math.min(prev + 1, lines.length));
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [shouldReduceMotion, revealedCount, lines, theme.motion]);

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  const handleRevealAll = () => {
    if (!allRevealed) {
      setRevealedCount(lines.length);
    }
  };

  return (
    <section
      aria-labelledby="intro-main-heading"
      className="mx-auto flex w-full max-w-lg flex-col items-center px-1 pt-4 pb-20 text-center"
    >
      <p
        id="intro-recipient-greeting"
        className="mb-6 text-sm font-medium tracking-wide text-[var(--primary)]"
      >
        Untuk {recipientDisplayName}
      </p>

      <div
        aria-live="polite"
        onClick={handleRevealAll}
        className={[
          "w-full space-y-4",
          allRevealed ? "" : "cursor-pointer",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {lines.map((line, index) => {
          if (line.trim().length === 0) {
            return (
              <div
                key={`pause-${index}`}
                aria-hidden="true"
                className="h-3 sm:h-4"
              />
            );
          }

          const isRevealed = index < effectiveVisibleCount;
          const isPrimaryLine = index === primaryLineIndex;
          const LineComponent = isPrimaryLine ? motion.h1 : motion.p;

          return (
            <LineComponent
              key={`line-${index}`}
              id={isPrimaryLine ? "intro-main-heading" : undefined}
              aria-hidden={!isRevealed ? true : undefined}
              initial={
                isPrimaryLine && !shouldReduceMotion
                  ? { opacity: 0, y: 10 }
                  : false
              }
              animate={{
                opacity: isRevealed ? 1 : 0,
                y: isRevealed ? 0 : shouldReduceMotion ? 0 : 8,
              }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.01 }
                  : {
                      duration: theme.motionConfig.durationSec * 0.75,
                      ease: easeTuple,
                    }
              }
              className={
                isPrimaryLine
                  ? "font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl"
                  : "font-serif text-xl leading-relaxed text-[var(--text)] sm:text-2xl"
              }
            >
              {line}
            </LineComponent>
          );
        })}
      </div>

      <div className="mt-10 flex min-h-[52px] w-full justify-center">
        {allRevealed ? (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { duration: 0.35, ease: easeTuple }
            }
            className="w-full sm:w-auto"
          >
            <button
              type="button"
              onClick={onNext}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--primary)] px-7 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:min-w-[180px]"
            >
              Lanjut
            </button>
          </motion.div>
        ) : null}
      </div>
    </section>
  );
}
