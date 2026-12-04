"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { requestStartGiftMusic } from "@/components/gift/MusicPlayer";
import { initAnniversaryScrollMotion } from "@/templates/anniversary/scroll-motion";
import type { AnniversaryContent } from "@/templates/anniversary/schema";
import type { ScrollExperienceProps } from "@/templates/types";
import { ClosingSection } from "./ClosingSection";
import { GallerySection } from "./GallerySection";
import { HeroSection } from "./HeroSection";
import { InteractiveSection } from "./InteractiveSection";
import { LetterSection } from "./LetterSection";
import { LoadingHookStage } from "./LoadingHookStage";
import { TimelineSection } from "./TimelineSection";

type ExperienceStage = "loading" | "hook" | "story";

/**
 * Pengalaman scroll lengkap template `anniversary`:
 * loading -> hook -> hero -> timeline -> gallery? -> letter? -> interactive+preClosing? -> closing.
 */
export function AnniversaryScrollExperience({
  content,
  theme,
  photoUrls,
  onFirstSceneStart,
  onRestart,
}: ScrollExperienceProps<AnniversaryContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [stage, setStage] = useState<ExperienceStage>("loading");
  const [scrollProgress, setScrollProgress] = useState(0);
  const storyContainerRef = useRef<HTMLElement | null>(null);

  const handleAdvanceToHook = useCallback(() => {
    setStage((prev) => (prev === "loading" ? "hook" : prev));
  }, []);

  const handleStartStory = useCallback(() => {
    requestStartGiftMusic();
    setStage("story");
    onFirstSceneStart?.();
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [onFirstSceneStart]);

  const handleRestartStory = useCallback(() => {
    setScrollProgress(0);
    setStage("loading");
    if (typeof window !== "undefined") {
      window.scrollTo({
        top: 0,
        behavior: shouldReduceMotion ? "auto" : "smooth",
      });
    }
    onRestart?.();
  }, [shouldReduceMotion, onRestart]);

  useEffect(() => {
    if (stage !== "story" || !storyContainerRef.current) {
      return;
    }

    const cleanupMotion = initAnniversaryScrollMotion(
      storyContainerRef.current,
      theme.motion,
      shouldReduceMotion,
    );

    const updateProgress = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(100);
        return;
      }
      const next = Math.min(
        100,
        Math.max(0, (window.scrollY / maxScroll) * 100),
      );
      setScrollProgress(next);
    };

    const rafId = window.requestAnimationFrame(updateProgress);
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });

    return () => {
      cleanupMotion();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [stage, theme.motion, shouldReduceMotion]);

  if (stage === "loading" || stage === "hook") {
    return (
      <LoadingHookStage
        stage={stage}
        loadingText={content.scenes.loading.text}
        hookText={content.scenes.hook.text}
        hookNickname={content.scenes.hook.nickname}
        recipientName={content.recipient.name}
        recipientNickname={content.recipient.nickname}
        senderName={content.sender.name}
        shouldReduceMotion={shouldReduceMotion}
        onAdvanceToHook={handleAdvanceToHook}
        onStartStory={handleStartStory}
      />
    );
  }

  const roundedProgress = Math.round(scrollProgress);

  return (
    <div className="min-h-[100dvh] w-full">
      <header className="sticky top-0 z-30 w-full bg-[var(--bg)]/85 backdrop-blur-sm">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={roundedProgress}
          aria-label={`Progres membaca cerita: ${roundedProgress}%`}
          className="h-1 w-full bg-[var(--border)]"
        >
          <div
            className={
              shouldReduceMotion
                ? "h-full bg-[var(--primary)]"
                : "h-full bg-[var(--primary)] transition-[width] duration-150 ease-out motion-reduce:transition-none"
            }
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      </header>

      <main ref={storyContainerRef} className="w-full pb-8">
        <HeroSection
          title={content.scenes.hero.title}
          subtitle={content.scenes.hero.subtitle}
          cta={content.scenes.hero.cta}
          recipientName={content.recipient.name}
          recipientNickname={content.recipient.nickname}
          senderName={content.sender.name}
          shouldReduceMotion={shouldReduceMotion}
        />

        <TimelineSection
          items={content.scenes.timeline.items}
          photos={content.photos}
          photoUrls={photoUrls}
        />

        <GallerySection
          enabled={content.scenes.gallery.enabled}
          captionsFromPhotos={content.scenes.gallery.captionsFromPhotos}
          photos={content.photos}
          photoUrls={photoUrls}
        />

        <LetterSection
          enabled={content.scenes.letter.enabled}
          text={content.scenes.letter.text}
          recipientName={content.recipient.name}
          recipientNickname={content.recipient.nickname}
          senderName={content.sender.name}
          motion={theme.motion}
          shouldReduceMotion={shouldReduceMotion}
        />

        <InteractiveSection
          enabled={content.scenes.interactive.enabled}
          question={content.scenes.interactive.question}
          yesLabel={content.scenes.interactive.yesLabel}
          noLabel={content.scenes.interactive.noLabel}
          afterYes={content.scenes.interactive.afterYes}
          shouldReduceMotion={shouldReduceMotion}
        />

        <ClosingSection
          headline={content.scenes.closing.headline}
          date={content.scenes.closing.date}
          message={content.scenes.closing.message}
          senderName={content.sender.name}
          shouldReduceMotion={shouldReduceMotion}
          onRestart={handleRestartStory}
        />
      </main>
    </div>
  );
}
