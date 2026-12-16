"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Image as ImageIcon } from "lucide-react";
import { GiftBrandFooter } from "@/components/gift/GiftPrimitives";
import { KeepsakeCard } from "@/components/gift/KeepsakeCard";
import { ScratchPolaroid } from "@/components/gift/ScratchPolaroid";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { fireConfetti, resetConfetti } from "@/lib/confetti";
import { playSfx } from "@/lib/sfx";
import type { BirthdayStoryContent } from "@/templates/birthday-story/schema";
import type { SceneProps } from "@/templates/types";

const NEUTRAL_PHOTO_ALT = "Foto kenangan ulang tahun";

/**
 * Scene penutup `birthday-story` dengan polaroid gosok interaktif,
 * pemilih foto thumbnail, tiket perayaan keepsake, konfeti, dan footer Temu Waktu.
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
  const [hasUnlockedPolaroid, setHasUnlockedPolaroid] = useState(false);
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
      playSfx("celebrate");
      fireConfetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.62 },
        colors,
        disableForReducedMotion: true,
      });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      resetConfetti();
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

  const trimmedPolaroidCaption = polaroidCaption.trim();
  const trimmedPhotoCaption = activePhoto?.caption.trim() ?? "";

  const displayCaption =
    safeActiveIndex === initialPhotoIndex
      ? trimmedPolaroidCaption || trimmedPhotoCaption
      : trimmedPhotoCaption;

  const photoAlt =
    safeActiveIndex === initialPhotoIndex
      ? trimmedPolaroidCaption || trimmedPhotoCaption || NEUTRAL_PHOTO_ALT
      : trimmedPhotoCaption || NEUTRAL_PHOTO_ALT;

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

  const recipientDisplay =
    content.recipient.nickname.trim() || content.recipient.name.trim();

  return (
    <section
      aria-labelledby="finale-headline"
      className="gift-paper-dots mx-auto flex w-full max-w-lg flex-col items-center rounded-3xl px-2 pt-3 pb-24 text-center"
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
        className="break-words font-playful text-3xl font-semibold leading-tight text-[var(--text)] sm:text-4xl"
      >
        {headline}
      </motion.h1>

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : {
                duration: giftTheme.motionConfig.durationSec,
                delay: 0.08,
                ease: easeTuple,
              }
        }
        className="mt-7 w-full"
      >
        <ScratchPolaroid
          src={isImageBroken ? undefined : rawPhotoUrl}
          alt={photoAlt}
          caption={displayCaption}
          badge={photos.length > 0 ? `Foto ${safeActiveIndex + 1}` : undefined}
          tilt="left"
          scratchable={!hasUnlockedPolaroid}
          initiallyRevealed={hasUnlockedPolaroid}
          fallbackText="Kenangan manis di hari spesialmu."
          onRevealed={() => {
            setHasUnlockedPolaroid(true);
            if (!shouldReduceMotion) {
              fireConfetti({
                particleCount: 36,
                spread: 56,
                origin: { y: 0.55 },
                colors: [giftTheme.tokens.primary, giftTheme.tokens.accent],
                disableForReducedMotion: true,
              });
            }
          }}
          onError={() => {
            if (activePhoto) {
              markAssetFailed(activePhoto.assetId);
            }
          }}
        />
      </motion.div>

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
                onClick={() => {
                  playSfx("tap");
                  setActivePhotoIndex(index);
                }}
                aria-label={thumbLabel}
                aria-pressed={isSelected}
                className={[
                  "relative flex h-12 w-12 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 bg-[var(--surface)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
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

      <div className="mt-8 w-full">
        <KeepsakeCard
          variant="ticket"
          badge="KADO ULANG TAHUN"
          headline={headline}
          recipientName={recipientDisplay}
          senderName={content.sender.name}
          signature={content.scenes.letter.signature.trim() || undefined}
        />
      </div>

      <GiftBrandFooter
        onRestart={
          onRestart
            ? () => {
                playSfx("tap");
                onRestart();
              }
            : undefined
        }
      />
    </section>
  );
}
