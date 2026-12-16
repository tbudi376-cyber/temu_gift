"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  GiftMediaFrame,
  GiftPaperCard,
} from "@/components/gift/GiftPrimitives";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { playSfx } from "@/lib/sfx";

export interface GallerySectionProps {
  enabled: boolean;
  captionsFromPhotos: boolean;
  photos: Array<{ assetId: string; caption: string }>;
  photoUrls: Record<string, string>;
}

/**
 * Galeri polaroid miring bergantian dengan lencana nomor kenangan dan lightbox aksesibel.
 * Tidak dirender bila dimatikan atau daftar foto kosong.
 */
export function GallerySection({
  enabled,
  captionsFromPhotos,
  photos,
  photoUrls,
}: GallerySectionProps) {
  const theme = useGiftTheme();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  const safeActiveIndex =
    activeIndex !== null && photos.length > 0
      ? Math.min(Math.max(activeIndex, 0), photos.length - 1)
      : null;

  useEffect(() => {
    if (safeActiveIndex === null) {
      wasOpenRef.current = false;
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        const dialogEl = dialogRef.current;
        if (!dialogEl) {
          return;
        }
        const focusables = Array.from(
          dialogEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) {
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogEl.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogEl.contains(active)) {
          event.preventDefault();
          first.focus();
        }
        return;
      }

      if (event.key === "Escape") {
        setActiveIndex(null);
        lastTriggerRef.current?.focus();
      } else if (event.key === "ArrowRight" && photos.length > 1) {
        playSfx("tap");
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev + 1) % photos.length,
        );
      } else if (event.key === "ArrowLeft" && photos.length > 1) {
        playSfx("tap");
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev - 1 + photos.length) % photos.length,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [safeActiveIndex, photos.length]);

  if (!enabled || photos.length === 0) {
    return null;
  }

  const closeLightbox = () => {
    playSfx("tap");
    setActiveIndex(null);
    lastTriggerRef.current?.focus();
  };

  const activePhoto =
    safeActiveIndex !== null ? photos[safeActiveIndex] : null;
  const activeAlt =
    activePhoto?.caption.trim() ||
    (safeActiveIndex !== null
      ? `Foto kenangan ${safeActiveIndex + 1}`
      : "Foto kenangan");

  return (
    <section
      aria-labelledby="anniversary-gallery-heading"
      className="mx-auto w-full max-w-xl px-5 py-10"
    >
      <header data-anniv-reveal="" className="text-center sm:text-left">
        <h2
          id="anniversary-gallery-heading"
          className="font-serif text-[clamp(1.375rem,4vw,1.875rem)] font-semibold leading-snug text-[var(--text)]"
        >
          Galeri Kenangan
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
          Ketuk foto polaroid mana saja untuk melihat lebih dekat.
        </p>
      </header>

      <div
        className={[
          "mt-7 grid grid-cols-1 gap-6",
          photos.length > 1 ? "sm:grid-cols-2" : "mx-auto max-w-md",
        ].join(" ")}
      >
        {photos.map((photo, index) => {
          const caption = photo.caption.trim();
          const alt = caption || `Foto kenangan ${index + 1}`;
          const src = photoUrls[photo.assetId];
          const tiltClass =
            index % 2 === 0
              ? "-rotate-[1.2deg] hover:rotate-0 motion-reduce:rotate-0"
              : "rotate-[1.2deg] hover:rotate-0 motion-reduce:rotate-0";

          return (
            <button
              key={`${photo.assetId}-${index}`}
              type="button"
              data-anniv-reveal=""
              onClick={(event) => {
                playSfx("tap");
                lastTriggerRef.current = event.currentTarget;
                setActiveIndex(index);
              }}
              aria-label={`Buka pratinjau: ${alt}`}
              className={[
                "group relative block min-h-[44px] w-full cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 pb-4 text-left transition-all hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none",
                theme.preset.isDark ? "ring-1 ring-[var(--border)]" : "shadow-md",
                tiltClass,
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <span className="mb-2 inline-flex rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                #{String(index + 1).padStart(2, "0")}
              </span>

              <GiftMediaFrame src={src} alt={alt} loading="lazy" />

              {captionsFromPhotos && caption ? (
                <p className="mt-3 break-words px-1 font-script text-xl leading-snug text-[var(--text)]">
                  {caption}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      {safeActiveIndex !== null && activePhoto ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto kenangan"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeLightbox();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg)]/95 p-4 backdrop-blur-sm"
        >
          <GiftPaperCard
            elevation="lifted"
            padding="md"
            className="w-full max-w-lg"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-[var(--muted)]">
                Foto {safeActiveIndex + 1} dari {photos.length}
              </p>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeLightbox}
                aria-label="Tutup pratinjau foto"
                className={[
                  "inline-flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border bg-[var(--bg)] text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  theme.preset.isDark
                    ? "border-[var(--muted)]/45"
                    : "border-[var(--border)]",
                ].join(" ")}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <GiftMediaFrame
              src={photoUrls[activePhoto.assetId]}
              alt={activeAlt}
              loading="eager"
            />

            {captionsFromPhotos && activePhoto.caption.trim() ? (
              <p className="mt-4 break-words text-center font-script text-xl leading-snug text-[var(--text)] sm:text-2xl">
                {activePhoto.caption.trim()}
              </p>
            ) : null}

            {photos.length > 1 ? (
              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setActiveIndex(
                      (safeActiveIndex - 1 + photos.length) % photos.length,
                    );
                  }}
                  aria-label="Foto sebelumnya"
                  className={[
                    "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-1.5 rounded-xl border bg-[var(--bg)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                    theme.preset.isDark
                      ? "border-[var(--muted)]/45"
                      : "border-[var(--border)]",
                  ].join(" ")}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setActiveIndex((safeActiveIndex + 1) % photos.length);
                  }}
                  aria-label="Foto berikutnya"
                  className={[
                    "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center gap-1.5 rounded-xl border bg-[var(--bg)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                    theme.preset.isDark
                      ? "border-[var(--muted)]/45"
                      : "border-[var(--border)]",
                  ].join(" ")}
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </GiftPaperCard>
        </div>
      ) : null}
    </section>
  );
}
