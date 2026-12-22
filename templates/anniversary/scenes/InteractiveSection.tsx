"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, Heart } from "lucide-react";
import {
  GiftPaperCard,
  GiftPrimaryButton,
  GiftSecondaryButton,
} from "@/components/gift/GiftPrimitives";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { fireConfetti, resetConfetti } from "@/lib/confetti";
import { playSfx, triggerHaptic } from "@/lib/sfx";

export interface InteractiveSectionProps {
  enabled: boolean;
  question: string;
  yesLabel: string;
  noLabel: string;
  afterYes: string;
  shouldReduceMotion: boolean;
  closingRevealed?: boolean;
  isNightActive?: boolean;
  onAnswerYes?: () => void;
  onContinueToClosing?: () => void;
}

interface ArenaSlot {
  left: string;
  top: string;
  transform: string;
}

const SAFE_ARENA_SLOTS: readonly ArenaSlot[] = [
  { left: "50%", top: "0%", transform: "translate(-50%, 0%)" },
  { left: "100%", top: "0%", transform: "translate(-100%, 0%)" },
  { left: "0%", top: "100%", transform: "translate(0%, -100%)" },
  { left: "100%", top: "100%", transform: "translate(-100%, -100%)" },
  { left: "0%", top: "0%", transform: "translate(0%, 0%)" },
] as const;

const MAX_DODGE_ATTEMPTS = 5;

const TEASING_MESSAGES: readonly string[] = [
  "Eh, tombolnya geser sedikit. Yakin tidak mau?",
  "Masih menghindar nih, coba pikirkan lagi ya.",
  "Wah, tombolnya lincah sekali hari ini.",
  "Sedikit lagi—masa tidak mau mencoba tombol satunya?",
  "Oke deh, tombolnya sudah tenang sekarang. Tombol di atas masih menunggu ya!",
];

/**
 * Bagian interaktif dengan tombol Ya yang selalu stabil dan tombol Tidak
 * penghindar yang aman untuk sentuhan HP, keyboard, maupun pointer mouse.
 * Memilih Ya membuka blok `preClosing` (`afterYes`), melepaskan lentera, SFX celebrate, dan konfeti.
 */
export function InteractiveSection({
  enabled,
  question,
  yesLabel,
  noLabel,
  afterYes,
  shouldReduceMotion,
  closingRevealed = false,
  onAnswerYes,
  onContinueToClosing,
}: InteractiveSectionProps) {
  const theme = useGiftTheme();
  const [attempts, setAttempts] = useState(0);
  const [slotIndex, setSlotIndex] = useState(0);
  const [answeredYes, setAnsweredYes] = useState(false);
  const [finalNoTapped, setFinalNoTapped] = useState(false);
  const preClosingRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!answeredYes || shouldReduceMotion || typeof window === "undefined") {
      return;
    }

    const colors = [theme.tokens.primary, theme.tokens.accent];
    fireConfetti({
      particleCount: 42,
      spread: 60,
      origin: { y: 0.65 },
      colors,
      disableForReducedMotion: true,
    });

    return () => {
      resetConfetti();
    };
  }, [
    answeredYes,
    shouldReduceMotion,
    theme.tokens.primary,
    theme.tokens.accent,
  ]);

  if (!enabled) {
    return null;
  }

  const triggerDodge = () => {
    if (answeredYes || attempts >= MAX_DODGE_ATTEMPTS) {
      return;
    }
    playSfx("tap");
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (!shouldReduceMotion) {
      setSlotIndex((prev) => (prev + 1) % SAFE_ARENA_SLOTS.length);
    }
  };

  const handleSelectYes = () => {
    playSfx("celebrate");
    triggerHaptic([20, 30, 40]);
    setAnsweredYes(true);
    setFinalNoTapped(false);
    onAnswerYes?.();
    window.requestAnimationFrame(() => {
      preClosingRef.current?.scrollIntoView({
        behavior: shouldReduceMotion ? "auto" : "smooth",
        block: "nearest",
      });
    });
  };

  const handleClickNo = () => {
    if (answeredYes) {
      return;
    }
    if (attempts < MAX_DODGE_ATTEMPTS) {
      triggerDodge();
      return;
    }
    playSfx("tap");
    setFinalNoTapped(true);
  };

  const activeSlot = shouldReduceMotion
    ? SAFE_ARENA_SLOTS[0]
    : SAFE_ARENA_SLOTS[slotIndex];

  const liveStatusMessage = answeredYes
    ? ""
    : finalNoTapped
      ? "Pilihanmu tetap kami hargai—kalau berubah pikiran, tombol di atas selalu siap diklik."
      : attempts > 0
        ? TEASING_MESSAGES[Math.min(attempts - 1, TEASING_MESSAGES.length - 1)]
        : "";

  const canSkipToClosing =
    !answeredYes &&
    attempts >= MAX_DODGE_ATTEMPTS &&
    !closingRevealed &&
    Boolean(onContinueToClosing);

  return (
    <section
      id="anniversary-interactive"
      aria-labelledby="anniversary-interactive-heading"
      className={[
        "mx-auto w-full max-w-xl scroll-mt-8 px-5 pt-10",
        closingRevealed ? "pb-10" : "pb-28",
      ].join(" ")}
    >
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
      >
        <GiftPaperCard
          elevation="lifted"
          padding="lg"
          className="mx-auto w-full text-center"
        >
          <p className="text-xs font-medium tracking-wider uppercase text-[var(--primary)]">
            Satu Pertanyaan Kecil
          </p>

          <h2
            id="anniversary-interactive-heading"
            className="mt-2.5 break-words font-serif text-xl font-semibold leading-snug text-[var(--text)] sm:text-2xl"
          >
            {question}
          </h2>

          {!answeredYes ? (
            <>
              <div className="relative mt-6 flex min-h-[180px] w-full flex-col justify-between gap-4">
                <div className="flex w-full justify-center">
                  <GiftPrimaryButton
                    type="button"
                    onClick={handleSelectYes}
                    className="w-full sm:w-auto sm:min-w-[200px]"
                  >
                    {yesLabel}
                  </GiftPrimaryButton>
                </div>

                <div className="relative min-h-[112px] w-full">
                  <GiftSecondaryButton
                    type="button"
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse") {
                        triggerDodge();
                      }
                    }}
                    onClick={handleClickNo}
                    style={{
                      left: activeSlot.left,
                      top: activeSlot.top,
                      transform: activeSlot.transform,
                    }}
                    className={[
                      "absolute w-max max-w-full",
                      shouldReduceMotion
                        ? ""
                        : "transition-[left,top,transform] duration-200 ease-out",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {noLabel}
                  </GiftSecondaryButton>
                </div>
              </div>

              <p
                role="status"
                aria-live="polite"
                className="mt-4 min-h-[1.5rem] text-sm leading-relaxed text-[var(--muted)]"
              >
                {liveStatusMessage}
              </p>

              {canSkipToClosing ? (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      onContinueToClosing?.();
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl px-4 py-2 text-sm font-medium text-[var(--primary)] underline underline-offset-4 transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    Tetap lanjut ke penutup
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div
              id="anniversary-pre-closing"
              ref={preClosingRef}
              role="status"
              aria-live="polite"
              className="mt-6 border-t border-[var(--border)] pt-6"
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg)] text-[var(--primary)]">
                <Heart className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 break-words font-serif text-lg leading-relaxed text-[var(--text)] sm:text-xl">
                {afterYes}
              </p>

              {!closingRevealed && onContinueToClosing ? (
                <div className="mt-6 flex justify-center">
                  <GiftPrimaryButton
                    type="button"
                    onClick={() => {
                      playSfx("tap");
                      onContinueToClosing();
                    }}
                    className="w-full sm:w-auto sm:min-w-[220px]"
                  >
                    <span>Buka Boarding Pass Kenangan</span>
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </GiftPrimaryButton>
                </div>
              ) : null}
            </div>
          )}
        </GiftPaperCard>
      </motion.div>
    </section>
  );
}
