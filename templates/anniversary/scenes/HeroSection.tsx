"use client";

import { ArrowDown } from "lucide-react";
import { GiftPrimaryButton } from "@/components/gift/GiftPrimitives";

export interface HeroSectionProps {
  title: string;
  subtitle: string;
  cta: string;
  recipientName: string;
  recipientNickname: string;
  senderName: string;
  shouldReduceMotion: boolean;
}

/**
 * Bagian pembuka cerita scroll berisi judul utama, subjudul, dan tombol
 * menuju linimasa perjalanan.
 */
export function HeroSection({
  title,
  subtitle,
  cta,
  recipientName,
  recipientNickname,
  senderName,
  shouldReduceMotion,
}: HeroSectionProps) {
  const displayRecipient = recipientNickname.trim() || recipientName.trim();
  const trimmedSender = senderName.trim();
  const eyebrow =
    displayRecipient && trimmedSender
      ? `${displayRecipient} & ${trimmedSender}`
      : "Lembar Kenangan";

  const handleScrollToTimeline = () => {
    const timelineEl = document.getElementById("anniversary-timeline");
    if (!timelineEl) {
      return;
    }
    timelineEl.scrollIntoView({
      behavior: shouldReduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <section
      aria-labelledby="anniversary-hero-title"
      className="mx-auto flex w-full max-w-xl flex-col items-center px-5 pt-14 pb-12 text-center sm:pt-20 sm:pb-16"
    >
      <p
        data-anniv-reveal=""
        className="text-xs font-medium tracking-wider uppercase text-[var(--primary)]"
      >
        {eyebrow}
      </p>

      <h1
        id="anniversary-hero-title"
        data-anniv-reveal=""
        className="mt-3 max-w-lg break-words font-serif text-[clamp(1.75rem,5vw,2.45rem)] font-semibold leading-[1.22] text-[var(--text)]"
      >
        {title}
      </h1>

      {subtitle.trim() ? (
        <p
          data-anniv-reveal=""
          className="mt-4 max-w-md break-words text-base leading-relaxed text-[var(--muted)] sm:text-[17px]"
        >
          {subtitle}
        </p>
      ) : null}

      <div data-anniv-reveal="" className="mt-8 flex w-full justify-center sm:w-auto">
        <GiftPrimaryButton
          type="button"
          onClick={handleScrollToTimeline}
          className="w-full sm:w-auto sm:min-w-[200px]"
        >
          <span>{cta}</span>
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </GiftPrimaryButton>
      </div>
    </section>
  );
}
