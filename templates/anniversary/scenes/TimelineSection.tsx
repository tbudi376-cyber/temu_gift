"use client";

import { useEffect, useRef, useState } from "react";
import { Check, MapPin } from "lucide-react";
import { GiftPaperCard } from "@/components/gift/GiftPrimitives";
import { ScratchPolaroid } from "@/components/gift/ScratchPolaroid";
import { playSfx, triggerHaptic } from "@/lib/sfx";
import { computeTimelineStampProgress } from "@/lib/tactile-helpers";
import type { AnniversaryTimelineItem } from "@/templates/anniversary/schema";

export interface TimelineSectionProps {
  items: AnniversaryTimelineItem[];
  photos: Array<{ assetId: string; caption: string }>;
  photoUrls: Record<string, string>;
}

/**
 * Peta Jalur Pos Kenangan `anniversary` menampilkan 3–8 pos berurutan
 * dengan garis jalur putus-putus, stempel progres interaktif, dan polaroid miring opsional.
 */
export function TimelineSection({
  items,
  photos,
  photoUrls,
}: TimelineSectionProps) {
  const [visitedIndices, setVisitedIndices] = useState<number[]>([]);
  const listRef = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    const listEl = listRef.current;
    if (!listEl || typeof IntersectionObserver === "undefined") {
      return;
    }

    const targets = Array.from(
      listEl.querySelectorAll<HTMLElement>("[data-pos-index]"),
    );
    if (targets.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: number[] = [];
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          const idxAttr = entry.target.getAttribute("data-pos-index");
          const parsed = idxAttr !== null ? Number.parseInt(idxAttr, 10) : -1;
          if (Number.isInteger(parsed) && parsed >= 0) {
            newlyVisible.push(parsed);
          }
        }
        if (newlyVisible.length > 0) {
          setVisitedIndices((prev) => {
            const next = new Set(prev);
            let changed = false;
            for (const idx of newlyVisible) {
              if (!next.has(idx)) {
                next.add(idx);
                changed = true;
              }
            }
            return changed ? Array.from(next) : prev;
          });
        }
      },
      { threshold: 0.35 },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items.length]);

  const progress = computeTimelineStampProgress(visitedIndices, items.length);

  const handleToggleStamp = (index: number) => {
    playSfx("stamp");
    triggerHaptic(15);
    setVisitedIndices((prev) =>
      prev.includes(index) ? prev : [...prev, index],
    );
  };

  return (
    <section
      id="anniversary-timeline"
      aria-labelledby="anniversary-timeline-heading"
      className="mx-auto w-full max-w-xl scroll-mt-10 px-5 py-10"
    >
      <header data-anniv-reveal="" className="text-center sm:text-left">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--primary)]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Peta Jalur Pos Kenangan</span>
        </div>

        <h2
          id="anniversary-timeline-heading"
          className="mt-3 font-serif text-[clamp(1.375rem,4vw,1.875rem)] font-semibold leading-snug text-[var(--text)]"
        >
          Jejak Langkah Kita
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
          Potongan pos perjalanan yang pelan-pelan membawa kita sampai hari ini.
        </p>

        {/* Tracker stempel progres */}
        <div
          aria-live="polite"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
        >
          <div>
            <p className="text-xs font-medium text-[var(--muted)]">
              Stempel Perjalanan
            </p>
            <p className="text-sm font-semibold text-[var(--text)]">
              {progress.visitedCount} / {progress.total} pos terbaca
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {items.map((item, idx) => {
              const stamped = visitedIndices.includes(idx);
              return (
                <span
                  key={`tracker-${idx}`}
                  title={item.title}
                  className={[
                    "inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-colors",
                    stamped
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]",
                  ].join(" ")}
                >
                  {stamped ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </header>

      <ol
        ref={listRef}
        className="relative ml-5 mt-8 space-y-7 border-l-2 border-dashed border-[var(--primary)]/45 pl-8 sm:ml-6 sm:pl-10"
      >
        {items.map((item, index) => {
          const validPhoto =
            item.photoIndex !== null &&
            item.photoIndex >= 0 &&
            item.photoIndex < photos.length
              ? photos[item.photoIndex]
              : null;
          const photoUrl = validPhoto
            ? photoUrls[validPhoto.assetId]
            : undefined;
          const photoAlt =
            validPhoto?.caption.trim() ||
            item.title.trim() ||
            `Foto momen ke-${index + 1}`;
          const isStamped = visitedIndices.includes(index);

          return (
            <li
              key={`timeline-${index}-${item.title}`}
              data-anniv-timeline-item=""
              data-pos-index={index}
              className="relative"
            >
              <button
                type="button"
                onClick={() => handleToggleStamp(index)}
                aria-pressed={isStamped}
                aria-label={
                  isStamped
                    ? `Pos ${index + 1}: ${item.title} sudah distempel`
                    : `Stempel pos ${index + 1}: ${item.title}`
                }
                className={[
                  "absolute -left-[55px] top-4 flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none sm:-left-[63px]",
                  isStamped
                    ? "animate-gift-stamp-pop border-[var(--surface)] bg-[var(--primary)] text-[var(--on-primary)]"
                    : "border-[var(--primary)] bg-[var(--surface)] text-[var(--primary)]",
                ].join(" ")}
              >
                {isStamped ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <span>{index + 1}</span>
                )}
              </button>

              <GiftPaperCard as="article" elevation="subtle" padding="md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wider uppercase text-[var(--muted)]">
                    Pos {index + 1}
                  </span>
                  {item.date.trim() ? (
                    <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--primary)]">
                      {item.date}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-2 break-words font-serif text-xl font-semibold leading-snug text-[var(--text)]">
                  {item.title}
                </h3>

                <p className="mt-2.5 break-words text-base leading-relaxed text-[var(--text)]">
                  {item.text}
                </p>

                {validPhoto ? (
                  <ScratchPolaroid
                    src={photoUrl}
                    alt={photoAlt}
                    caption={validPhoto.caption.trim() || undefined}
                    tilt={index % 2 === 0 ? "left" : "right"}
                    scratchable={false}
                    loading="lazy"
                    className="mt-5"
                  />
                ) : null}
              </GiftPaperCard>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
