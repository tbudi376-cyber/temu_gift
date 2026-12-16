"use client";

import { useEffect } from "react";
import { ArrowRight, Compass } from "lucide-react";
import {
  GiftPaperCard,
  GiftPrimaryButton,
  GiftSecondaryButton,
} from "@/components/gift/GiftPrimitives";
import { playSfx } from "@/lib/sfx";

export interface LoadingHookStageProps {
  stage: "loading" | "hook";
  loadingText: string;
  hookText: string;
  hookNickname: string;
  recipientName: string;
  recipientNickname: string;
  senderName: string;
  shouldReduceMotion: boolean;
  onAdvanceToHook: () => void;
  onStartStory: () => void;
}

/**
 * Tahap pembuka sebelum cerita scroll: layar muat singkat (~900ms) lalu
 * kartu ekspedisi pembuka (`hook`) dengan CTA utama sebagai ketukan pertama penerima.
 */
export function LoadingHookStage({
  stage,
  loadingText,
  hookText,
  hookNickname,
  recipientName,
  recipientNickname,
  senderName,
  shouldReduceMotion,
  onAdvanceToHook,
  onStartStory,
}: LoadingHookStageProps) {
  useEffect(() => {
    if (stage !== "loading") {
      return;
    }
    const delayMs = shouldReduceMotion ? 0 : 900;
    const timer = window.setTimeout(() => {
      onAdvanceToHook();
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [stage, shouldReduceMotion, onAdvanceToHook]);

  if (stage === "loading") {
    return (
      <section
        aria-label="Memuat cerita"
        className="gift-stationery-grain mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 pt-16 pb-28 text-center"
      >
        <div
          aria-hidden="true"
          className={[
            "h-9 w-9 rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]",
            shouldReduceMotion ? "" : "animate-spin",
          ]
            .filter(Boolean)
            .join(" ")}
        />
        <p
          role="status"
          aria-live="polite"
          className="mt-5 max-w-sm break-words font-serif text-lg leading-relaxed text-[var(--text)]"
        >
          {loadingText}
        </p>

        <div className="mt-8">
          <GiftSecondaryButton
            type="button"
            onClick={() => {
              playSfx("tap");
              onAdvanceToHook();
            }}
          >
            <span>Lanjut</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </GiftSecondaryButton>
        </div>
      </section>
    );
  }

  const displayName =
    hookNickname.trim() ||
    recipientNickname.trim() ||
    recipientName.trim() ||
    "Kamu";
  const trimmedSender = senderName.trim();

  return (
    <section
      aria-labelledby="anniversary-hook-heading"
      className="gift-stationery-grain mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 pt-16 pb-28 text-center"
    >
      <GiftPaperCard elevation="subtle" padding="lg" className="w-full max-w-md">
        <div
          aria-hidden="true"
          className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--primary)]"
        >
          <Compass className="h-5 w-5" />
        </div>

        <p className="text-sm font-medium tracking-wide text-[var(--primary)]">
          Untuk {displayName}
        </p>

        <h1
          id="anniversary-hook-heading"
          className="mt-3 break-words font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl"
        >
          {hookText}
        </h1>

        {trimmedSender ? (
          <p className="mt-4 text-sm text-[var(--muted)]">
            Sebuah perjalanan kecil dari {trimmedSender}
          </p>
        ) : null}

        <div className="mt-8 flex w-full justify-center">
          <GiftPrimaryButton
            type="button"
            onClick={() => {
              playSfx("tap");
              onStartStory();
            }}
            className="w-full sm:w-auto sm:min-w-[200px]"
          >
            <span>Mulai Cerita</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </GiftPrimaryButton>
        </div>
      </GiftPaperCard>
    </section>
  );
}
