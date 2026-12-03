"use client";

import {
  useState,
  type ComponentPropsWithRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { Image as ImageIcon, RotateCcw } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";

export interface GiftPrimaryButtonProps
  extends ComponentPropsWithRef<"button"> {
  fullWidth?: boolean;
}

/**
 * Tombol aksi utama gift dengan target sentuh >= 48px, kontras WCAG AA di 5 preset,
 * dan focus ring berbasis token `--primary`.
 */
export function GiftPrimaryButton({
  type = "button",
  fullWidth = false,
  className,
  children,
  ...rest
}: GiftPrimaryButtonProps) {
  return (
    <button
      type={type}
      className={[
        "inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-center text-base font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60",
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface GiftSecondaryButtonProps
  extends ComponentPropsWithRef<"button"> {
  fullWidth?: boolean;
}

/**
 * Tombol aksi sekunder gift dengan permukaan tonal `--surface`, target sentuh >= 48px,
 * dan penyesuaian batas untuk preset gelap maupun terang.
 */
export function GiftSecondaryButton({
  type = "button",
  fullWidth = false,
  className,
  children,
  ...rest
}: GiftSecondaryButtonProps) {
  const theme = useGiftTheme();

  return (
    <button
      type={type}
      className={[
        "inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border bg-[var(--surface)] px-5 py-3 text-center text-base font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60",
        theme.preset.isDark
          ? "border-[var(--muted)]/45"
          : "border-[var(--border)]",
        fullWidth ? "w-full" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface GiftPaperCardProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "article" | "section" | "figure";
  elevation?: "flat" | "subtle" | "lifted";
  padding?: "none" | "md" | "lg";
  children: ReactNode;
}

/**
 * Permukaan kertas surat dan konten gift berbasis pelapisan tonal (`--surface` di atas `--bg`)
 * tanpa bayangan berlebih atau kartu bersarang.
 */
export function GiftPaperCard({
  as: Tag = "div",
  elevation = "flat",
  padding = "md",
  className,
  children,
  ...rest
}: GiftPaperCardProps) {
  const theme = useGiftTheme();

  const elevationClass =
    elevation === "lifted"
      ? theme.preset.isDark
        ? "ring-1 ring-[var(--border)]"
        : "shadow-md"
      : elevation === "subtle"
        ? theme.preset.isDark
          ? ""
          : "shadow-sm"
        : "";

  const paddingClass =
    padding === "none"
      ? ""
      : padding === "lg"
        ? "px-6 py-7 sm:px-9 sm:py-9"
        : "p-6 sm:p-8";

  return (
    <Tag
      className={[
        "rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]",
        elevationClass,
        paddingClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export interface GiftMediaFrameProps {
  src?: string | null;
  alt: string;
  aspectClassName?: string;
  fallbackText?: string;
  loading?: "eager" | "lazy";
  className?: string;
  imgClassName?: string;
  onError?: () => void;
}

/**
 * Bingkai foto kenangan rasio 4:3 dengan `alt` wajib dan fallback ramah saat URL kosong atau gagal dimuat.
 */
export function GiftMediaFrame({
  src,
  alt,
  aspectClassName = "aspect-[4/3]",
  fallbackText = "Foto kenangan belum dapat ditampilkan.",
  loading,
  className,
  imgClassName,
  onError,
}: GiftMediaFrameProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const trimmedSrc = src?.trim() ?? "";
  const hasValidSrc = trimmedSrc.length > 0 && failedSrc !== trimmedSrc;
  const safeAlt = alt.trim() || "Foto kenangan";

  return (
    <div
      className={[
        "overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {hasValidSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={trimmedSrc}
          alt={safeAlt}
          loading={loading}
          onError={() => {
            setFailedSrc(trimmedSrc);
            onError?.();
          }}
          className={[
            aspectClassName,
            "w-full rounded-xl object-cover",
            imgClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        />
      ) : (
        <div
          className={[
            "flex w-full flex-col items-center justify-center gap-2.5 p-6 text-center",
            aspectClassName,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <span
            role="img"
            aria-label={safeAlt}
            className="inline-flex items-center justify-center"
          >
            <ImageIcon
              className="h-8 w-8 text-[var(--muted)]"
              aria-hidden="true"
            />
          </span>
          <p className="text-sm text-[var(--muted)]">{fallbackText}</p>
        </div>
      )}
    </div>
  );
}

export interface GiftBrandFooterProps {
  onRestart?: () => void;
  restartLabel?: string;
  className?: string;
}

/**
 * Penutup seragam di bagian akhir gift berisi tombol opsional putar ulang dan credit Temu Waktu.
 */
export function GiftBrandFooter({
  onRestart,
  restartLabel = "Putar ulang cerita",
  className,
}: GiftBrandFooterProps) {
  return (
    <footer
      className={[
        "mt-8 flex w-full flex-col items-center gap-8 text-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {onRestart ? (
        <div className="w-full sm:w-auto">
          <GiftSecondaryButton
            type="button"
            onClick={onRestart}
            className="w-full sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{restartLabel}</span>
          </GiftSecondaryButton>
        </div>
      ) : null}

      <p className="text-xs text-[var(--muted)]">Dibuat dengan Temu Waktu</p>
    </footer>
  );
}
