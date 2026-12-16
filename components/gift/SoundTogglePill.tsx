"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import {
  getSfxEnabled,
  playSfx,
  setSfxEnabled,
  subscribeSfxEnabled,
} from "@/lib/sfx";

export interface SoundTogglePillProps {
  variant?: "inline" | "floating";
  nightMode?: boolean;
  className?: string;
}

const getServerSfxSnapshot = () => true;

/**
 * Tombol pil ringkas untuk mengaktifkan atau mematikan efek suara mikro (SFX).
 * Aman hidrasi SSR dan tidak bertabrakan dengan dock MusicPlayer di viewport 360px.
 */
export function SoundTogglePill({
  variant = "inline",
  nightMode = false,
  className,
}: SoundTogglePillProps) {
  const theme = useGiftTheme();
  const enabled = useSyncExternalStore(
    subscribeSfxEnabled,
    getSfxEnabled,
    getServerSfxSnapshot,
  );

  const handleToggle = () => {
    const next = !enabled;
    setSfxEnabled(next);
    if (next) {
      playSfx("tap", { force: true });
    }
  };

  const label = enabled ? "Matikan efek suara" : "Aktifkan efek suara";

  const surfaceClass = nightMode
    ? "border-white/25 bg-[#1B1D27]/90 text-[#FFF5E4] shadow-md shadow-black/40 hover:border-[#E7C47A] focus-visible:outline-[#F5D993]"
    : theme.preset.isDark
      ? "border-[var(--muted)]/45 bg-[var(--surface)] text-[var(--text)] shadow-md shadow-black/40 hover:border-[var(--primary)] focus-visible:outline-[var(--primary)]"
      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm hover:border-[var(--primary)] focus-visible:outline-[var(--primary)]";

  const positionClass =
    variant === "floating"
      ? "fixed right-4 top-[max(0.75rem,calc(env(safe-area-inset-top)+0.5rem))] z-40"
      : "";

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={enabled}
      aria-label={label}
      title={label}
      className={[
        "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none",
        surfaceClass,
        positionClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {enabled ? (
        <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <VolumeX className="h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{enabled ? "Suara" : "Senyap"}</span>
    </button>
  );
}
