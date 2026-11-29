"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { motion, useReducedMotion } from "framer-motion";
import { Image as ImageIcon, RotateCcw } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

const NEUTRAL_PHOTO_ALT = "Foto kenangan ulang tahun";

/**
 * Scene penutup dengan bingkai polaroid, pemilih foto, konfeti terhormat gerak, dan credit brand.
 */
export function FinaleScene({
  content,
  photoUrls,
  onRestart,
}: SceneProps<BirthdayStoryContent>) {
  const giftTheme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const photos = content.photos;
  const { headline, polaroidPhotoIndex, polaroidCaption } =
    content.scenes.finale;

  const initialPhotoIndex =
    photos.length > 0
      ? Math.min(Math.max(polaroidPhotoIndex, 0), photos.length - 1)
      : 0;

  const [activePhotoIndex, setActivePhotoIndex] = useState(initialPhotoIndex);
  const [failedAssetIds, setFailedAssetIds] = useState<Record<string, boolean>>(
    {},
  );

  useEffect(() => {
    if (shouldReduceMotion || typeof window === "undefined") {
      return;
    }

    let cancelled = false;
    const colors = [giftTheme.tokens.primary, giftTheme.tokens.accent];

    const timer = window.setTimeout(() => {
      if (cancelled) {
        return;
      }
      try {
        void confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.62 },
          colors,
          disableForReducedMotion: true,
        });
      } catch {
        // Abaikan bila canvas tidak tersedia di lingkungan uji
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      try {
        confetti.reset();
      } catch {
        // Abaikan bila canvas tidak tersedia
      }
    };
  }, [shouldReduceMotion, giftTheme.tokens.primary, giftTheme.tokens.accent]);

  const safeActiveIndex =
    photos.length > 0
      ? Math.min(Math.max(activePhotoIndex, 0), photos.length - 1)
      : 0;
  const activePhoto = photos[safeActiveIndex];
  const rawPhotoUrl = activePhoto ? photoUrls[activePhoto.assetId] : undefined;
  const isImageBroken = activePhoto
    ? Boolean(failedAssetIds[activePhoto.assetId])
    : false;
  const hasDisplayablePhoto = Boolean(rawPhotoUrl) && !isImageBroken;

  const trimmedPolaroidCaption = polaroidCaption.trim();
  const trimmedPhotoCaption = activePhoto?.caption.trim() ?? "";

  const displayCaption =
    safeActiveIndex === initialPhotoIndex
      ? trimmedPolaroidCaption || trimmedPhotoCaption
      : trimmedPhotoCaption || trimmedPolaroidCaption;

  const photoAlt =
    safeActiveIndex === initialPhotoIndex
      ? trimmedPolaroidCaption || trimmedPhotoCaption || NEUTRAL_PHOTO_ALT
      : trimmedPhotoCaption || trimmedPolaroidCaption || NEUTRAL_PHOTO_ALT;

  const easeTuple: [number, number, number, number] = [
    giftTheme.motionConfig.ease[0],
    giftTheme.motionConfig.ease[1],
    giftTheme.motionConfig.ease[2],
    giftTheme.motionConfig.ease[3],
  ];

  const markAssetFailed = (assetId: string) => {
    setFailedAssetIds((prev) =>
      prev[assetId] ? prev : { ...prev, [assetId]: true },
    );
  };

  return (
    <section
      aria-labelledby="finale-headline"
      className="mx-auto flex w-full max-w-lg flex-col items-center pt-2 pb-24 text-center"
    >
      <motion.h1
        id="finale-headline"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { duration: giftTheme.motionConfig.durationSec, ease: easeTuple }
        }
        className="font-serif text-3xl font-semibold leading-tight text-[var(--text)] sm:text-4xl"
      >
        {headline}
      </motion.h1>

      <motion.figure
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : {
                duration: giftTheme.motionConfig.durationSec,
                delay: 0.1,
                ease: easeTuple,
              }
        }
        className={[
          "mt-7 w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 pb-5 sm:p-4 sm:pb-6",
          giftTheme.preset.isDark
            ? "ring-1 ring-[var(--border)]"
            : "shadow-md",
        ].join(" ")}
      >
        <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
          {hasDisplayablePhoto && rawPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={rawPhotoUrl}
              alt={photoAlt}
              onError={() => {
                if (activePhoto) {
                  markAssetFailed(activePhoto.assetId);
                }
              }}
              className="aspect-[4/3] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2.5 p-6 text-center">
              <ImageIcon
                className="h-8 w-8 text-[var(--muted)]"
                aria-hidden="true"
              />
              <p className="text-sm text-[var(--muted)]">
                Kenangan manis di hari spesialmu.
              </p>
            </div>
          )}
        </div>

        {displayCaption ? (
          <figcaption className="mt-4 px-2 font-script text-xl leading-snug text-[var(--text)] sm:text-2xl">
            {displayCaption}
          </figcaption>
        ) : null}
      </motion.figure>

      {photos.length > 1 ? (
        <nav
          aria-label="Pilih foto kenangan"
          className="mt-5 flex flex-wrap items-center justify-center gap-2.5"
        >
          {photos.map((photo, index) => {
            const thumbUrl = photoUrls[photo.assetId];
            const thumbBroken = Boolean(failedAssetIds[photo.assetId]);
            const isSelected = index === safeActiveIndex;
            const thumbLabel = photo.caption.trim()
              ? `Lihat foto ${index + 1}: ${photo.caption.trim()}`
              : `Lihat foto ${index + 1}`;

            return (
              <button
                key={`${photo.assetId}-${index}`}
                type="button"
                onClick={() => setActivePhotoIndex(index)}
                aria-label={thumbLabel}
                aria-pressed={isSelected}
                className={[
                  "relative flex h-12 w-12 min-h-[44px] min-w-[44px] items-center justify-center overflow-hidden rounded-xl border-2 bg-[var(--surface)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  isSelected
                    ? "border-[var(--primary)] ring-2 ring-[var(--primary)]/30"
                    : "border-[var(--border)] opacity-80 hover:opacity-100",
                ].join(" ")}
              >
                {thumbUrl && !thumbBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumbUrl}
                    alt=""
                    onError={() => markAssetFailed(photo.assetId)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon
                    className="h-4 w-4 text-[var(--muted)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>
      ) : null}

      {onRestart ? (
        <div className="mt-8 w-full sm:w-auto">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Putar ulang cerita</span>
          </button>
        </div>
      ) : null}

      <footer className="mt-10">
        <p className="text-xs text-[var(--muted)]">Dibuat dengan Temu Waktu</p>
      </footer>
    </section>
  );
}
