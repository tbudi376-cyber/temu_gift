import type { MotionStyle } from "@/lib/themes";

interface MotionPresetParams {
  duration: number;
  ease: string;
  y: number;
}

const MOTION_PRESETS: Record<MotionStyle, MotionPresetParams> = {
  calm: {
    duration: 0.75,
    ease: "power2.out",
    y: 18,
  },
  playful: {
    duration: 0.55,
    ease: "back.out(1.25)",
    y: 22,
  },
  cinematic: {
    duration: 1.0,
    ease: "power3.out",
    y: 26,
  },
};

/**
 * Menginisialisasi animasi scroll GSAP + ScrollTrigger hanya di klien saat
 * `prefers-reduced-motion` tidak aktif. Mengembalikan fungsi cleanup sinkron
 * yang aman meski unmount terjadi sebelum dynamic import GSAP selesai.
 */
export function initAnniversaryScrollMotion(
  container: HTMLElement,
  motion: MotionStyle,
  shouldReduceMotion: boolean,
): () => void {
  if (shouldReduceMotion || typeof window === "undefined") {
    return () => {};
  }

  let disposed = false;
  let ctx: { revert: () => void } | null = null;

  void (async () => {
    try {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);

      if (disposed || !container.isConnected) {
        return;
      }

      gsap.registerPlugin(ScrollTrigger);
      const preset = MOTION_PRESETS[motion];

      ctx = gsap.context(() => {
        const revealTargets = gsap.utils.toArray<HTMLElement>(
          "[data-anniv-reveal]",
          container,
        );

        for (const element of revealTargets) {
          gsap.from(element, {
            opacity: 0,
            y: preset.y,
            duration: preset.duration,
            ease: preset.ease,
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: element,
              start: "top 88%",
              once: true,
            },
          });
        }

        const timelineTargets = gsap.utils.toArray<HTMLElement>(
          "[data-anniv-timeline-item]",
          container,
        );

        for (let index = 0; index < timelineTargets.length; index += 1) {
          const item = timelineTargets[index];
          gsap.from(item, {
            opacity: 0,
            y: preset.y,
            duration: preset.duration,
            delay: (index % 2) * 0.06,
            ease: preset.ease,
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: item,
              start: "top 86%",
              once: true,
            },
          });
        }
      }, container);

      if (disposed) {
        ctx.revert();
        ctx = null;
        return;
      }

      ScrollTrigger.refresh();
    } catch {
      // Biarkan elemen tetap tampil normal jika modul animasi gagal dimuat.
    }
  })();

  return () => {
    disposed = true;
    if (ctx) {
      ctx.revert();
      ctx = null;
    }
  };
}
