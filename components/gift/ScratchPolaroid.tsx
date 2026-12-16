"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { GiftMediaFrame } from "@/components/gift/GiftPrimitives";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import { playSfx, triggerHaptic } from "@/lib/sfx";
import {
  calculateScratchedRatio,
  shouldAutoRevealScratch,
} from "@/lib/tactile-helpers";

export interface ScratchPolaroidProps {
  src?: string | null;
  alt: string;
  caption?: string;
  badge?: string;
  tilt?: "left" | "right" | "none";
  scratchable?: boolean;
  initiallyRevealed?: boolean;
  scratchHint?: string;
  onRevealed?: () => void;
  onError?: () => void;
  fallbackText?: string;
  loading?: "eager" | "lazy";
  className?: string;
}

/**
 * Bingkai polaroid kertas dengan kemiringan halus, lencana opsional, caption tulisan tangan,
 * serta mode gosok interaktif berbasis Canvas 2D dan tombol aksesibel "Buka foto langsung".
 */
export function ScratchPolaroid({
  src,
  alt,
  caption,
  badge,
  tilt = "none",
  scratchable = false,
  initiallyRevealed = false,
  scratchHint = "Gosok lapisan ini atau buka langsung di bawah",
  onRevealed,
  onError,
  fallbackText = "Foto kenangan belum dapat ditampilkan.",
  loading = "eager",
  className,
}: ScratchPolaroidProps) {
  const theme = useGiftTheme();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [revealed, setRevealed] = useState(
    () => !scratchable || initiallyRevealed,
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const strokeCountRef = useRef(0);
  const onRevealedRef = useRef(onRevealed);

  useEffect(() => {
    onRevealedRef.current = onRevealed;
  }, [onRevealed]);

  const effectiveRevealed =
    !scratchable || initiallyRevealed || shouldReduceMotion || revealed;

  const revealNow = useCallback(() => {
    setRevealed((prev) => {
      if (prev) {
        return prev;
      }
      playSfx("stamp");
      triggerHaptic(25);
      onRevealedRef.current?.();
      return true;
    });
  }, []);

  useEffect(() => {
    if (effectiveRevealed) {
      return;
    }
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }

    const rect = container.getBoundingClientRect();
    const width = Math.max(260, Math.round(rect.width) || 320);
    const height = Math.max(195, Math.round(rect.height) || 240);
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, theme.tokens.primary);
    grad.addColorStop(0.55, theme.tokens.accent);
    grad.addColorStop(1, theme.tokens.primary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 10;
    for (let x = -height; x < width + height; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = theme.tokens.onPrimary;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 16px sans-serif";
    ctx.fillText("Gosok Foto Kenangan", width / 2, height / 2 - 10);
    ctx.font = "500 12px sans-serif";
    ctx.fillText("Usap dengan jari atau kursor", width / 2, height / 2 + 14);
  }, [
    effectiveRevealed,
    theme.tokens.primary,
    theme.tokens.accent,
    theme.tokens.onPrimary,
  ]);

  const checkScratchThreshold = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    try {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const ratio = calculateScratchedRatio(imageData.data, 6);
      if (shouldAutoRevealScratch(ratio)) {
        revealNow();
      }
    } catch {
      // Abaikan bila readback canvas dibatasi
    }
  }, [revealNow]);

  const eraseAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    strokeCountRef.current += 1;
    if (strokeCountRef.current % 6 === 0) {
      checkScratchThreshold();
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (effectiveRevealed) {
      return;
    }
    isDrawingRef.current = true;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Abaikan jika pointer capture tidak didukung
    }
    eraseAt(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || effectiveRevealed) {
      return;
    }
    eraseAt(event.clientX, event.clientY);
  };

  const handlePointerEnd = () => {
    if (!isDrawingRef.current) {
      return;
    }
    isDrawingRef.current = false;
    checkScratchThreshold();
  };

  const tiltClass =
    tilt === "left"
      ? "-rotate-[1.5deg] motion-reduce:rotate-0"
      : tilt === "right"
        ? "rotate-[1.5deg] motion-reduce:rotate-0"
        : "";

  const trimmedCaption = caption?.trim();
  const trimmedBadge = badge?.trim();

  return (
    <div
      className={[
        "mx-auto flex w-full max-w-sm flex-col items-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <figure
        className={[
          "relative w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 pb-5 transition-transform duration-300 motion-reduce:transition-none sm:p-4 sm:pb-6",
          theme.preset.isDark ? "ring-1 ring-[var(--border)]" : "shadow-md",
          tiltClass,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {trimmedBadge ? (
          <span className="mb-2.5 inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--primary)]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{trimmedBadge}</span>
          </span>
        ) : null}

        <div ref={containerRef} className="relative overflow-hidden rounded-xl">
          <GiftMediaFrame
            src={src}
            alt={alt}
            fallbackText={fallbackText}
            loading={loading}
            onError={onError}
          />

          {!effectiveRevealed ? (
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              className="absolute inset-0 h-full w-full cursor-crosshair touch-none rounded-xl"
            />
          ) : null}
        </div>

        {trimmedCaption ? (
          <figcaption
            className={[
              "mt-4 break-words px-2 text-center font-script text-xl leading-snug text-[var(--text)] sm:text-2xl",
              !effectiveRevealed ? "opacity-50" : "opacity-100",
            ].join(" ")}
          >
            {effectiveRevealed ? trimmedCaption : "Foto masih tertutup foil..."}
          </figcaption>
        ) : null}
      </figure>

      {scratchable ? (
        <div className="mt-4 flex flex-col items-center gap-2 text-center">
          <p role="status" aria-live="polite" className="text-xs text-[var(--muted)]">
            {effectiveRevealed ? "Foto kenangan terbuka." : scratchHint}
          </p>

          {!effectiveRevealed ? (
            <button
              type="button"
              onClick={revealNow}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              Buka foto langsung
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
