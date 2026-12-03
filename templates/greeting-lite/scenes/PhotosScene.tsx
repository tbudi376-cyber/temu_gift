"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  GiftMediaFrame,
  GiftPrimaryButton,
} from "@/components/gift/GiftPrimitives";
import {
  MAX_GREETING_LITE_PHOTOS,
  type GreetingLiteContent,
} from "@/templates/greeting-lite/schema";
import type { SceneProps } from "@/templates/types";

const NEUTRAL_PHOTO_ALT = "Foto kenangan";

/**
 * Scene foto opsional `greeting-lite` untuk 1 foto besar di tengah
 * atau grid bersih 2-4 foto (maksimal 4 foto).
 */
export function PhotosScene({
  content,
  theme,
  photoUrls,
  onNext,
}: SceneProps<GreetingLiteContent>) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const photos = content.photos.slice(0, MAX_GREETING_LITE_PHOTOS);

  if (!content.scenes.photos.enabled || photos.length === 0) {
    return null;
  }

  const easeTuple: [number, number, number, number] = [
    theme.motionConfig.ease[0],
    theme.motionConfig.ease[1],
    theme.motionConfig.ease[2],
    theme.motionConfig.ease[3],
  ];

  const isSinglePhoto = photos.length === 1;

  return (
    <section
      aria-labelledby="greeting-photos-heading"
      className="mx-auto flex w-full max-w-xl flex-col items-center pt-2 pb-16"
    >
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0.01 }
            : { duration: theme.motionConfig.durationSec, ease: easeTuple }
        }
        className="w-full"
      >
        <h1
          id="greeting-photos-heading"
          className="text-center font-serif text-2xl font-semibold leading-snug text-[var(--text)] sm:text-3xl"
        >
          Momen Pilihan
        </h1>

        {isSinglePhoto ? (
          <figure className="mx-auto mt-6 w-full max-w-md">
            <GiftMediaFrame
              src={photoUrls[photos[0].assetId]}
              alt={photos[0].caption.trim() || NEUTRAL_PHOTO_ALT}
              loading="eager"
            />
            {photos[0].caption.trim() ? (
              <figcaption className="mt-3 break-words text-center text-sm leading-relaxed text-[var(--muted)]">
                {photos[0].caption.trim()}
              </figcaption>
            ) : null}
          </figure>
        ) : (
          <div className="mt-6 grid w-full grid-cols-1 gap-5 sm:grid-cols-2">
            {photos.map((photo, index) => {
              const trimmedCaption = photo.caption.trim();
              return (
                <figure key={`${photo.assetId}-${index}`} className="w-full">
                  <GiftMediaFrame
                    src={photoUrls[photo.assetId]}
                    alt={trimmedCaption || `${NEUTRAL_PHOTO_ALT} ${index + 1}`}
                    loading={index < 2 ? "eager" : "lazy"}
                  />
                  {trimmedCaption ? (
                    <figcaption className="mt-2.5 break-words text-sm leading-relaxed text-[var(--muted)]">
                      {trimmedCaption}
                    </figcaption>
                  ) : null}
                </figure>
              );
            })}
          </div>
        )}

        <div className="mt-8 flex justify-center">
          <GiftPrimaryButton
            type="button"
            onClick={onNext}
            className="w-full sm:w-auto sm:min-w-[180px]"
          >
            Lanjut
          </GiftPrimaryButton>
        </div>
      </motion.div>
    </section>
  );
}
