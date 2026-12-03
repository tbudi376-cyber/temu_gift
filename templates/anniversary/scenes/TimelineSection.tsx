"use client";

import {
  GiftMediaFrame,
  GiftPaperCard,
} from "@/components/gift/GiftPrimitives";
import type { AnniversaryTimelineItem } from "@/templates/anniversary/schema";

export interface TimelineSectionProps {
  items: AnniversaryTimelineItem[];
  photos: Array<{ assetId: string; caption: string }>;
  photoUrls: Record<string, string>;
}

/**
 * Garis linimasa vertikal tonal menampilkan 3–8 momen berurutan
 * lengkap dengan tanggal, judul, cerita singkat, dan foto opsional.
 */
export function TimelineSection({
  items,
  photos,
  photoUrls,
}: TimelineSectionProps) {
  return (
    <section
      id="anniversary-timeline"
      aria-labelledby="anniversary-timeline-heading"
      className="mx-auto w-full max-w-xl scroll-mt-10 px-5 py-10"
    >
      <header data-anniv-reveal="" className="text-center sm:text-left">
        <h2
          id="anniversary-timeline-heading"
          className="font-serif text-[clamp(1.375rem,4vw,1.875rem)] font-semibold leading-snug text-[var(--text)]"
        >
          Jejak Langkah Kita
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
          Potongan waktu yang pelan-pelan membawa kita sampai hari ini.
        </p>
      </header>

      <ol className="relative mt-8 space-y-6 border-l-2 border-[var(--border)] pl-6 sm:pl-8">
        {items.map((item, index) => {
          const validPhoto =
            item.photoIndex !== null &&
            item.photoIndex >= 0 &&
            item.photoIndex < photos.length
              ? photos[item.photoIndex]
              : null;
          const photoUrl = validPhoto ? photoUrls[validPhoto.assetId] : undefined;
          const photoAlt =
            validPhoto?.caption.trim() ||
            item.title.trim() ||
            `Foto momen ke-${index + 1}`;

          return (
            <li
              key={`timeline-${index}-${item.title}`}
              data-anniv-timeline-item=""
              className="relative"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[31px] top-6 h-3.5 w-3.5 rounded-full border-2 border-[var(--surface)] bg-[var(--primary)] sm:-left-[39px]"
              />

              <GiftPaperCard as="article" elevation="subtle" padding="md">
                {item.date.trim() ? (
                  <p className="text-xs font-medium tracking-wide text-[var(--primary)]">
                    {item.date}
                  </p>
                ) : null}

                <h3 className="mt-1 break-words font-serif text-xl font-semibold leading-snug text-[var(--text)]">
                  {item.title}
                </h3>

                <p className="mt-2.5 break-words text-base leading-relaxed text-[var(--text)]">
                  {item.text}
                </p>

                {validPhoto ? (
                  <div className="mt-4">
                    <GiftMediaFrame
                      src={photoUrl}
                      alt={photoAlt}
                      loading="lazy"
                    />
                  </div>
                ) : null}
              </GiftPaperCard>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
