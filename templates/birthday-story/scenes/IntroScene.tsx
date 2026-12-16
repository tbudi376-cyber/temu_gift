"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { requestStartGiftMusic } from "@/components/gift/MusicPlayer";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { WaxSealEnvelope } from "@/components/gift/WaxSealEnvelope";
import { playSfx } from "@/lib/sfx";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

/**
 * Scene pembuka `birthday-story` bergaya storybook playful:
 * diawali amplop bersegel lilin 3D, lalu kartu stiker ceria bertahap.
 */
export function IntroScene({
  content,
  theme,
  onNext,
}: SceneProps<BirthdayStoryContent>) {
  const giftTheme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const lines = content.scenes.intro.lines;
  const recipientDisplayName =
    content.recipient.nickname.trim() || content.recipient.name.trim();
  const firstNonEmptyIndex = lines.findIndex((line) => line.trim().length > 0);
  const primaryLineIndex = firstNonEmptyIndex >= 0 ? firstNonEmptyIndex : 0;

  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [revealedCount, setRevealedCount] = useState(() =>
    Math.min(lines.length, primaryLineIndex + 1),
  );
  const revealedCardRef = useRef<HTMLDivElement | null>(null);
  const wasEnvelopeOpenedRef = useRef(false);

  useEffect(() => {
    if (envelopeOpened && !wasEnvelopeOpenedRef.current) {
      wasEnvelopeOpenedRef.current = true;
      revealedCardRef.current?.focus({ preventScroll: true });
    }
  }, [envelopeOpened]);

  const effectiveVisibleCount = shouldReduceMotion
    ? lines.length
    : Math.min(revealedCount, lines.length);
  const allRevealed = effectiveVisibleCount >= lines.length;

  useEffect(() => {
    if (!envelopeOpened || shouldReduceMotion || revealedCount >= lines.length) {
      return;
    }

    const currentLine = lines[revealedCount - 1] ?? "";
    const baseMs =
      theme.motion === "playful"
        ? 480
        : theme.motion === "cinematic"
          ? 760
          : 620;
    const delayMs = currentLine.trim().length === 0 ? 280 : baseMs;

    const timer = window.setTimeout(() => {
      setRevealedCount((prev) => Math.min(prev + 1, lines.length));
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [envelopeOpened, shouldReduceMotion, revealedCount, lines, theme.motion]);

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

  if (!envelopeOpened) {
    return (
      <section
        aria-label="Amplop pembuka hadiah ulang tahun"
        className="gift-paper-dots mx-auto flex w-full max-w-lg flex-col items-center rounded-3xl px-2 py-4 text-center"
      >
        <WaxSealEnvelope
          variant="playful"
          badge="Kado Ulang Tahun"
          recipientLabel={
            recipientDisplayName ? `Untuk ${recipientDisplayName}` : "Untukmu"
          }
          title="Ada cerita spesial buatmu"
          sealLabel="Buka Amplop"
          actionHint="Ketuk segel di atas untuk membuka halaman ceritamu"
          onOpen={() => {
            requestStartGiftMusic();
          }}
          onOpened={() => {
            setEnvelopeOpened(true);
          }}
        />
      </section>
    );
  }

  return (
    <section
      aria-labelledby="intro-main-heading"
      className="gift-paper-dots mx-auto flex w-full max-w-lg flex-col items-center rounded-3xl px-2 pt-3 pb-16 text-center"
    >
      <motion.div
        ref={revealedCardRef}
        tabIndex={-1}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { duration: theme.motionConfig.durationSec * 0.85, ease: easeTuple }
        }
        className={[
          "w-full rounded-3xl border-2 bg-[var(--surface)] px-5 py-7 focus:outline-none sm:px-8 sm:py-9",
          giftTheme.preset.isDark
            ? "border-[var(--primary)] ring-2 ring-[var(--primary)]/20"
            : "border-[var(--text)]/80 shadow-[0_8px_0_rgba(0,0,0,0.1)]",
        ].join(" ")}
      >
        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-1 text-xs font-semibold text-[var(--primary)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span id="intro-recipient-greeting">
            Untuk {recipientDisplayName || "Kamu"}
          </span>
        </div>

        <div
          aria-live="polite"
          onClick={handleRevealAll}
          className={[
            "w-full space-y-3.5",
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
                  className="h-2 sm:h-3"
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
                        duration: theme.motionConfig.durationSec * 0.7,
                        ease: easeTuple,
                      }
                }
                className={
                  isPrimaryLine
                    ? "break-words font-playful text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl"
                    : "break-words font-sans text-lg leading-relaxed text-[var(--text)] sm:text-xl"
                }
              >
                {line}
              </LineComponent>
            );
          })}
        </div>

        {!allRevealed ? (
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={handleRevealAll}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl px-4 py-2 text-xs font-medium text-[var(--primary)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Tampilkan semua
            </button>
          </div>
        ) : null}

        <div className="mt-8 flex min-h-[52px] w-full justify-center">
          {allRevealed ? (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.01 }
                  : { duration: 0.3, ease: easeTuple }
              }
              className="w-full sm:w-auto"
            >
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
            </motion.div>
          ) : null}
        </div>
      </motion.div>
    </section>
  );
}
