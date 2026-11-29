"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

/**
 * Scene surat pribadi dengan permukaan kertas surat dan tipografi baca yang nyaman.
 */
export function LetterScene({
  content,
  theme,
  onNext,
}: SceneProps<BirthdayStoryContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const paragraphs = content.scenes.letter.paragraphs;
  const signature = content.scenes.letter.signature.trim();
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
      aria-labelledby="letter-heading"
      className="mx-auto flex w-full max-w-[65ch] flex-col pt-2 pb-20"
    >
      <motion.article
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
        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-7 sm:px-9 sm:py-9"
      >
        <header className="mb-6 border-b border-[var(--border)] pb-4">
          <h1
            id="letter-heading"
            className="text-sm font-medium text-[var(--primary)]"
          >
            Surat untuk {recipientDisplayName}
          </h1>
        </header>

        <div className="space-y-4">
          {paragraphs.map((paragraph, index) => (
            <p
              key={`letter-p-${index}`}
              className={
                index === 0
                  ? "break-words font-serif text-lg leading-relaxed text-[var(--text)] sm:text-[19px]"
                  : "break-words text-base leading-relaxed text-[var(--text)] sm:text-[17px]"
              }
            >
              {paragraph}
            </p>
          ))}
        </div>

        {signature ? (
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
        )}
      </motion.article>

      <div className="mt-7 flex justify-center sm:justify-start">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--primary)] px-7 py-3 text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto sm:min-w-[180px]"
        >
          Lanjut
        </button>
      </div>
    </section>
  );
}
