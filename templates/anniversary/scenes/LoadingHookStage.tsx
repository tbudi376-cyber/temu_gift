"use client";

import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import {
  GiftPrimaryButton,
  GiftSecondaryButton,
} from "@/components/gift/GiftPrimitives";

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
 * layar pancingan (`hook`) dengan CTA utama sebagai ketukan pertama penerima.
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
        className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 pt-10 pb-28 text-center"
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
          <GiftSecondaryButton type="button" onClick={onAdvanceToHook}>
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
      className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 pt-10 pb-28 text-center"
    >
      <p className="text-sm font-medium tracking-wide text-[var(--primary)]">
        Untuk {displayName}
      </p>

      <h1
        id="anniversary-hook-heading"
        className="mt-4 max-w-md break-words font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl"
      >
        {hookText}
      </h1>

      {trimmedSender ? (
        <p className="mt-4 text-sm text-[var(--muted)]">
          Sebuah catatan kecil dari {trimmedSender}
        </p>
      ) : null}

      <div className="mt-9 flex w-full justify-center sm:w-auto">
        <GiftPrimaryButton
          type="button"
          onClick={onStartStory}
          className="w-full sm:w-auto sm:min-w-[200px]"
        >
          <span>Mulai Cerita</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </GiftPrimaryButton>
      </div>
    </section>
  );
}
