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

  const enabledScenes = useMemo(
    () => template.scenes.filter((scene) => scene.isEnabled(content)),
    [template.scenes, content],
  );

  const totalScenes = enabledScenes.length;
  const safeIndex =
    totalScenes > 0 ? Math.min(currentIndex, totalScenes - 1) : 0;
  const activeScene = totalScenes > 0 ? enabledScenes[safeIndex] : null;

  useEffect(() => {
    if (!firstSceneStartedRef.current && totalScenes > 0) {
      firstSceneStartedRef.current = true;
      onFirstSceneStart?.();
    }
  }, [totalScenes, onFirstSceneStart]);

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
    setCurrentIndex((prev) => (prev + 1 < totalScenes ? prev + 1 : prev));
  };

  const handleRestart = () => {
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
            const isCompletedOrCurrent = index <= safeIndex;
            return (
              <span
                key={scene.id}
                aria-hidden="true"
                className="h-1 flex-1 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor: isCompletedOrCurrent
                    ? "var(--primary)"
                    : "var(--border)",
                  opacity: index === safeIndex ? 1 : isCompletedOrCurrent ? 0.65 : 0.7,
                }}
              />
            );
          })}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-6">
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
