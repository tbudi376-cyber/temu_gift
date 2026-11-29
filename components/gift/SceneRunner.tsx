"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import type { TemplateDefinition } from "@/templates/types";

export interface SceneRunnerProps<TContent = Record<string, unknown>> {
  template: TemplateDefinition<TContent>;
  content: TContent;
  photoUrls: Record<string, string>;
  onFirstSceneStart?: () => void;
  onRestart?: () => void;
  className?: string;
}

/**
 * Menjalankan rangkaian scene template secara berurutan (tanpa pengurutan ulang),
 * dengan indikator progres aksesibel dan transisi yang menghormati prefers-reduced-motion.
 */
export function SceneRunner<TContent = Record<string, unknown>>({
  template,
  content,
  photoUrls,
  onFirstSceneStart,
  onRestart,
  className,
}: SceneRunnerProps<TContent>) {
  const theme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [currentIndex, setCurrentIndex] = useState(0);
  const firstSceneStartedRef = useRef(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const hasInteractedRef = useRef(false);

  const enabledScenes = useMemo(
    () => template.scenes.filter((scene) => scene.isEnabled(content)),
    [template.scenes, content],
  );

  const totalScenes = enabledScenes.length;
  const safeIndex =
    totalScenes > 0 ? Math.min(currentIndex, totalScenes - 1) : 0;
  const activeScene = totalScenes > 0 ? enabledScenes[safeIndex] : null;
  const prevSceneIndexRef = useRef(safeIndex);

  useEffect(() => {
    if (!firstSceneStartedRef.current && totalScenes > 0) {
      firstSceneStartedRef.current = true;
      onFirstSceneStart?.();
    }
  }, [totalScenes, onFirstSceneStart]);

  useEffect(() => {
    if (!hasInteractedRef.current) {
      prevSceneIndexRef.current = safeIndex;
      return;
    }
    if (prevSceneIndexRef.current === safeIndex) {
      return;
    }
    prevSceneIndexRef.current = safeIndex;
    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
    mainRef.current?.focus({ preventScroll: true });
  }, [safeIndex, shouldReduceMotion]);

  if (!activeScene) {
    return (
      <main
        className={[
          "mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 py-8 text-center",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <p className="text-base text-[var(--muted)]">
          Belum ada bagian cerita yang aktif untuk ditampilkan.
        </p>
      </main>
    );
  }

  const ActiveSceneComponent = activeScene.component;
  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  const handleNext = () => {
    hasInteractedRef.current = true;
    setCurrentIndex((prev) => (prev + 1 < totalScenes ? prev + 1 : prev));
  };

  const handleRestart = () => {
    hasInteractedRef.current = true;
    setCurrentIndex(0);
    onRestart?.();
  };

  return (
    <div
      className={[
        "flex min-h-[100dvh] w-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <header className="mx-auto w-full max-w-xl px-5 pt-4 pb-2">
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={totalScenes}
          aria-valuenow={safeIndex + 1}
          aria-label={`Progres cerita: bagian ${safeIndex + 1} dari ${totalScenes}, ${activeScene.label}`}
          className="flex items-center gap-1.5"
        >
          {enabledScenes.map((scene, index) => {
            const isDone = index < safeIndex;
            const isCurrent = index === safeIndex;
            return (
              <span
                key={scene.id}
                aria-hidden="true"
                className="h-1 flex-1 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor:
                    isDone || isCurrent ? "var(--primary)" : "var(--muted)",
                  opacity: isDone ? 1 : isCurrent ? 1 : 0.38,
                }}
              />
            );
          })}
        </div>
      </header>

      <main
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 pt-6 pb-28 focus:outline-none"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeScene.id}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : {
                    duration: theme.motionConfig.durationSec,
                    ease: easeTuple,
                  }
            }
            className="w-full"
          >
            <ActiveSceneComponent
              content={content}
              theme={theme}
              photoUrls={photoUrls}
              onNext={handleNext}
              onRestart={handleRestart}
            />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
