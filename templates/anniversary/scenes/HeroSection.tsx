"use client";

import { ArrowDown, Compass } from "lucide-react";
import { GiftPrimaryButton } from "@/components/gift/GiftPrimitives";
import { playSfx } from "@/lib/sfx";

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
 * Bagian pembuka cerita scroll `anniversary` bergaya ekspedisi puitis
 * dengan lencana pasangan, judul editorial serif, dan tombol ke peta linimasa.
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
    playSfx("tap");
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
      className="mx-auto flex w-full max-w-xl flex-col items-center px-5 pt-16 pb-12 text-center sm:pt-20 sm:pb-16"
    >
      <div
        data-anniv-reveal=""
        className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium tracking-wider uppercase text-[var(--primary)] shadow-xs"
      >
        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{eyebrow}</span>
      </div>

      <h1
        id="anniversary-hero-title"
        data-anniv-reveal=""
        className="mt-5 max-w-lg break-words font-serif text-[clamp(1.75rem,5vw,2.5rem)] font-semibold leading-[1.2] text-[var(--text)]"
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

      <div
        data-anniv-reveal=""
        aria-hidden="true"
        className="mt-6 flex w-36 items-center gap-2"
      >
        <span className="h-px flex-1 border-t border-dashed border-[var(--border)]" />
        <span className="h-2 w-2 rounded-full bg-[var(--primary)]/70" />
        <span className="h-px flex-1 border-t border-dashed border-[var(--border)]" />
      </div>

      <div
        data-anniv-reveal=""
        className="mt-7 flex w-full justify-center sm:w-auto"
      >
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
