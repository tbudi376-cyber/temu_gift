"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { playSfx } from "@/lib/sfx";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

/**
 * Scene surat `birthday-story` di atas kertas catatan bergaris dengan aksen washi tape.
 */
export function LetterScene({
  content,
  theme,
  onNext,
}: SceneProps<BirthdayStoryContent>) {
  const giftTheme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const paragraphs = content.scenes.letter.paragraphs;
  const signature = content.scenes.letter.signature.trim();
  const recipientDisplayName =
    content.recipient.nickname.trim() || content.recipient.name.trim();

  const [visibleCount, setVisibleCount] = useState(1);
  const effectiveVisibleCount = shouldReduceMotion
    ? paragraphs.length
    : Math.min(visibleCount, paragraphs.length);
  const allRevealed = effectiveVisibleCount >= paragraphs.length;

  useEffect(() => {
    if (shouldReduceMotion || visibleCount >= paragraphs.length) {
      return;
    }
    const delayMs =
      theme.motion === "playful"
        ? 450
        : theme.motion === "cinematic"
          ? 750
          : 600;
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + 1, paragraphs.length));
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [shouldReduceMotion, visibleCount, paragraphs.length, theme.motion]);

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  return (
    <section
      aria-labelledby="letter-heading"
      className="gift-paper-dots mx-auto flex w-full max-w-[65ch] flex-col rounded-3xl px-2 pt-4 pb-16"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : {
                duration: theme.motionConfig.durationSec,
                ease: easeTuple,
              }
        }
        className="relative w-full"
      >
        {/* Aksen selotip washi tape CSS di atas kertas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 left-1/2 z-10 h-6 w-28 -translate-x-1/2 -rotate-2 rounded-sm border border-[var(--primary)]/30 bg-[var(--accent)]/35 backdrop-blur-[1px]"
        />

        <article
          className={[
            "gift-letter-lines w-full rounded-3xl border-2 bg-[var(--surface)] px-6 py-8 text-[var(--text)] sm:px-9 sm:py-10",
            giftTheme.preset.isDark
              ? "border-[var(--primary)] ring-1 ring-[var(--border)]"
              : "border-[var(--text)]/75 shadow-[0_8px_0_rgba(0,0,0,0.08)]",
          ].join(" ")}
        >
          <header className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
            <h1
              id="letter-heading"
              className="font-playful text-base font-semibold text-[var(--primary)]"
            >
              Surat untuk {recipientDisplayName}
            </h1>

            {!allRevealed ? (
              <button
                type="button"
                onClick={() => setVisibleCount(paragraphs.length)}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--primary)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Tampilkan semua
              </button>
            ) : null}
          </header>

          <div className="space-y-8">
            {paragraphs.slice(0, effectiveVisibleCount).map((paragraph, index) => (
              <p
                key={`letter-p-${index}`}
                className={
                  index === 0
                    ? "break-words font-serif text-lg leading-[2rem] text-[var(--text)] sm:text-[19px]"
                    : "break-words text-base leading-[2rem] text-[var(--text)] sm:text-[17px]"
                }
              >
                {paragraph}
              </p>
            ))}
          </div>

          {allRevealed ? (
            signature ? (
              <footer className="mt-8 pt-2">
                <p className="break-words font-script text-2xl leading-snug text-[var(--primary)] sm:text-[28px]">
                  {signature}
                </p>
              </footer>
            ) : (
              <footer className="mt-8 pt-2">
                <p className="break-words text-sm font-medium text-[var(--muted)]">
                  Dengan hangat, {content.sender.name}
                </p>
              </footer>
            )
          ) : null}
        </article>
      </motion.div>

      <div className="mt-7 flex justify-center sm:justify-start">
        <button
          type="button"
          onClick={() => {
            playSfx("tap");
            onNext();
          }}
          className="gift-chunky-btn inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--primary)] px-7 py-3 font-playful text-base font-semibold text-[var(--on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto sm:min-w-[200px]"
        >
          Lanjut
        </button>
      </div>
    </section>
  );
}
