"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import {
  GiftPaperCard,
  GiftPrimaryButton,
} from "@/components/gift/GiftPrimitives";
import { WaxSealEnvelope } from "@/components/gift/WaxSealEnvelope";
import { playSfx } from "@/lib/sfx";
import type { MotionStyle } from "@/lib/themes";

export interface LetterSectionProps {
  enabled: boolean;
  text: string;
  recipientName: string;
  recipientNickname: string;
  senderName: string;
  motion: MotionStyle;
  shouldReduceMotion: boolean;
  isNightActive?: boolean;
  continueLabel?: string;
  hasContinued?: boolean;
  isBottomSection?: boolean;
  onContinue?: () => void;
}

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
 * Bagian surat pribadi di fase malam `anniversary`:
 * diawali amplop segel hati 3D (`WaxSealEnvelope`), lalu membuka kertas surat bergaris
 * berkontras tinggi dengan efek ketik bertahap dan tombol "Tampilkan seluruh surat".
 */
export function LetterSection({
  enabled,
  text,
  recipientName,
  recipientNickname,
  senderName,
  motion,
  shouldReduceMotion,
  isNightActive = false,
  continueLabel = "Lanjut ke Pertanyaan",
  hasContinued = false,
  isBottomSection = false,
  onContinue,
}: LetterSectionProps) {
  const fullText = text.trim();
  const [envelopeOpened, setEnvelopeOpened] = useState(false);
  const [typedLength, setTypedLength] = useState(() =>
    fullText.length > 0 ? 1 : 0,
  );
  const [showAll, setShowAll] = useState(false);
  const letterHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const wasEnvelopeOpenedRef = useRef(false);

  useEffect(() => {
    if (envelopeOpened && !wasEnvelopeOpenedRef.current) {
      wasEnvelopeOpenedRef.current = true;
      letterHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [envelopeOpened]);

  useEffect(() => {
    if (
      !enabled ||
      fullText.length === 0 ||
      shouldReduceMotion ||
      showAll ||
      !envelopeOpened
    ) {
      return;
    }

    if (typedLength >= fullText.length) {
      return;
    }

    const step = CHARS_PER_TICK[motion];
    const intervalMs = TICK_INTERVAL_MS[motion];
    const timer = window.setTimeout(() => {
      setTypedLength((prev) => Math.min(prev + step, fullText.length));
    }, intervalMs);

    return () => window.clearTimeout(timer);
  }, [
    enabled,
    fullText.length,
    shouldReduceMotion,
    showAll,
    envelopeOpened,
    typedLength,
    motion,
  ]);

  if (!enabled || fullText.length === 0) {
    return null;
  }

  const isFullyRevealed =
    shouldReduceMotion || showAll || typedLength >= fullText.length;
  const visibleText = isFullyRevealed
    ? fullText
    : fullText.slice(0, typedLength);
  const paragraphs = visibleText.split(/\n{2,}/).filter((p) => p.length > 0);
  const recipientDisplay =
    recipientNickname.trim() || recipientName.trim() || "Kamu";
  const trimmedSender = senderName.trim();

  return (
    <section
      aria-labelledby="anniversary-letter-heading"
      className={[
        "mx-auto w-full max-w-xl px-5 pt-12",
        isBottomSection ? "pb-28" : "pb-12",
      ].join(" ")}
    >
      {!envelopeOpened ? (
        <div data-anniv-reveal="">
          <WaxSealEnvelope
            variant="romantic"
            nightSurface={isNightActive}
            badge="Di Bawah Langit Malam"
            recipientLabel={`Surat untuk ${recipientDisplay}`}
            title="Ada catatan hati untukmu"
            sealLabel="Buka Surat"
            actionHint="Ketuk segel hati untuk membuka surat ini"
            onOpened={() => {
              setEnvelopeOpened(true);
            }}
          />
        </div>
      ) : (
        <div>
          <GiftPaperCard
            as="article"
            elevation="lifted"
            padding="lg"
            className="gift-letter-lines mx-auto w-full max-w-[65ch]"
          >
            <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
              <h2
                ref={letterHeadingRef}
                tabIndex={-1}
                id="anniversary-letter-heading"
                className="text-sm font-medium text-[var(--primary)] focus:outline-none"
              >
                Surat untuk {recipientDisplay}
              </h2>

              {!isFullyRevealed ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowAll(true);
                    setTypedLength(fullText.length);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--primary)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  Tampilkan seluruh surat
                </button>
              ) : null}
            </header>

            <div aria-live="off" className="min-h-[6rem] space-y-8">
              {paragraphs.length > 0 ? (
                paragraphs.map((paragraph, index) => (
                  <p
                    key={`anniv-letter-p-${index}`}
                    className={
                      index === 0
                        ? "whitespace-pre-line break-words font-serif text-lg leading-[2rem] text-[var(--text)] sm:text-[19px]"
                        : "whitespace-pre-line break-words text-base leading-[2rem] text-[var(--text)] sm:text-[17px]"
                    }
                  >
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  Menulis catatan...
                </p>
              )}
            </div>

            {trimmedSender ? (
              <footer className="mt-8 pt-2">
                <p className="break-words font-script text-2xl leading-snug text-[var(--primary)] sm:text-[28px]">
                  Dengan hangat, {trimmedSender}
                </p>
              </footer>
            ) : null}
          </GiftPaperCard>

          {!hasContinued && onContinue ? (
            <div className="mt-7 flex justify-center">
              <GiftPrimaryButton
                type="button"
                onClick={() => {
                  playSfx("tap");
                  onContinue();
                }}
                className={[
                  "w-full sm:w-auto sm:min-w-[220px]",
                  isNightActive ? "focus-visible:outline-[#F5D993]" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span>{continueLabel}</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </GiftPrimaryButton>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
