"use client";

import dynamic from "next/dynamic";
import type { AnniversaryContent } from "@/templates/anniversary/schema";
import type { ScrollExperienceProps } from "@/templates/types";

/**
 * Pembungkus Client Component untuk `next/dynamic(..., { ssr: false })` agar
 * `AnniversaryScrollExperience` dan `gsap` hanya dimuat di klien dan tidak
 * terbawa ke bundel route `birthday-story` maupun `greeting-lite` atau memicu
 * galat Server Component `ssr: false` saat `next build`.
 */
export const AnniversaryScrollLoader = dynamic<
  ScrollExperienceProps<AnniversaryContent>
>(
  () =>
    import("./AnniversaryScrollExperience").then(
      (mod) => mod.AnniversaryScrollExperience,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[100dvh] w-full flex-col items-center justify-center px-5 py-12 text-center"
      >
        <div
          aria-hidden="true"
          className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)] motion-reduce:animate-none"
        />
        <p className="mt-4 text-sm text-[var(--muted)]">
          Menyiapkan lembar kenangan...
        </p>
      </div>
    ),
  },
);
