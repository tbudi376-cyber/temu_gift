"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { requestStartGiftMusic } from "@/components/gift/MusicPlayer";
import { NightAtmosphereLayer } from "@/components/gift/NightAtmosphereLayer";
import { SoundTogglePill } from "@/components/gift/SoundTogglePill";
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
 * loading -> hook -> fase siang (hero -> peta pos timeline -> galeri) ->
 * fase malam bertahap (surat segel hati -> interaktif lentera -> boarding pass penutup).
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
  const [isNightActive, setIsNightActive] = useState(false);
  const [lanternsReleased, setLanternsReleased] = useState(false);
  const [hasAdvancedFromLetter, setHasAdvancedFromLetter] = useState(false);
  const [hasRevealedClosing, setHasRevealedClosing] = useState(false);
  const storyContainerRef = useRef<HTMLElement | null>(null);
  const nightArcRef = useRef<HTMLDivElement | null>(null);

  const hasLetter =
    content.scenes.letter.enabled &&
    content.scenes.letter.text.trim().length > 0;
  const hasInteractive = content.scenes.interactive.enabled;
  const showInteractive =
    hasInteractive && (!hasLetter || hasAdvancedFromLetter);
  const showClosing =
    (!hasLetter && !hasInteractive) ||
    (hasLetter && !hasInteractive && hasAdvancedFromLetter) ||
    (hasInteractive && showInteractive && hasRevealedClosing);

  const scrollToElementById = useCallback(
    (elementId: string) => {
      if (typeof window === "undefined") {
        return;
      }
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(elementId);
          el?.scrollIntoView({
            behavior: shouldReduceMotion ? "auto" : "smooth",
            block: "start",
          });
        });
      });
    },
    [shouldReduceMotion],
  );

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

  const handleContinueFromLetter = useCallback(() => {
    setHasAdvancedFromLetter(true);
    scrollToElementById(
      hasInteractive ? "anniversary-interactive" : "anniversary-closing",
    );
  }, [hasInteractive, scrollToElementById]);

  const handleContinueToClosing = useCallback(() => {
    setHasRevealedClosing(true);
    scrollToElementById("anniversary-closing");
  }, [scrollToElementById]);

  const handleRestartStory = useCallback(() => {
    setScrollProgress(0);
    setIsNightActive(false);
    setLanternsReleased(false);
    setHasAdvancedFromLetter(false);
    setHasRevealedClosing(false);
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

    return () => {
      cleanupMotion();
    };
  }, [stage, theme.motion, shouldReduceMotion]);

  useEffect(() => {
    if (stage !== "story") {
      return;
    }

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
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [stage, showInteractive, showClosing]);

  useEffect(() => {
    if (stage !== "story") {
      return;
    }
    const target = nightArcRef.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNightActive(entry.isIntersecting);
        }
      },
      { rootMargin: "-25% 0px -25% 0px", threshold: 0 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [stage]);

  if (stage === "loading" || stage === "hook") {
    return (
      <div className="relative min-h-[100dvh] w-full">
        {stage === "hook" ? <SoundTogglePill variant="floating" /> : null}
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
      </div>
    );
  }

  const roundedProgress = Math.round(scrollProgress);

  return (
    <div className="relative isolate min-h-[100dvh] w-full">
      <NightAtmosphereLayer
        active={isNightActive}
        releaseLanterns={lanternsReleased}
        shouldReduceMotion={shouldReduceMotion}
      />

      <SoundTogglePill variant="floating" nightMode={isNightActive} />

      <header
        className={[
          "sticky top-0 z-30 w-full backdrop-blur-sm transition-colors duration-700 motion-reduce:transition-none",
          isNightActive ? "bg-[#101122]/85" : "bg-[var(--bg)]/85",
        ].join(" ")}
      >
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

      <main ref={storyContainerRef} className="relative z-10 w-full pb-8">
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

        <div ref={nightArcRef} className="w-full">
          <LetterSection
            enabled={content.scenes.letter.enabled}
            text={content.scenes.letter.text}
            recipientName={content.recipient.name}
            recipientNickname={content.recipient.nickname}
            senderName={content.sender.name}
            motion={theme.motion}
            shouldReduceMotion={shouldReduceMotion}
            isNightActive={isNightActive}
            continueLabel={
              hasInteractive
                ? "Lanjut ke Pertanyaan"
                : "Buka Boarding Pass Kenangan"
            }
            hasContinued={hasAdvancedFromLetter}
            isBottomSection={!showInteractive && !showClosing}
            onContinue={handleContinueFromLetter}
          />

          {showInteractive ? (
            <InteractiveSection
              enabled={content.scenes.interactive.enabled}
              question={content.scenes.interactive.question}
              yesLabel={content.scenes.interactive.yesLabel}
              noLabel={content.scenes.interactive.noLabel}
              afterYes={content.scenes.interactive.afterYes}
              shouldReduceMotion={shouldReduceMotion}
              closingRevealed={showClosing}
              isNightActive={isNightActive}
              onAnswerYes={() => setLanternsReleased(true)}
              onContinueToClosing={handleContinueToClosing}
            />
          ) : null}

          {showClosing ? (
            <ClosingSection
              headline={content.scenes.closing.headline}
              date={content.scenes.closing.date}
              message={content.scenes.closing.message}
              senderName={content.sender.name}
              recipientName={content.recipient.name}
              recipientNickname={content.recipient.nickname}
              shouldReduceMotion={shouldReduceMotion}
              isNightActive={isNightActive}
              onReachClosing={() => setLanternsReleased(true)}
              onRestart={handleRestartStory}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}
