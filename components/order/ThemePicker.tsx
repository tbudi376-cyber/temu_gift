"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import {
  MOTION_CONFIGS,
  MOTION_STYLES,
  THEME_PRESET_IDS,
  THEME_PRESETS,
  type GiftThemeConfig,
  type MotionStyle,
  type ThemePresetId,
} from "@/lib/themes";

export interface ThemePickerProps {
  value: GiftThemeConfig;
  onChange: (next: GiftThemeConfig) => void;
  syncMotionOnPresetChange?: boolean;
  id?: string;
}

const MOTION_DESCRIPTIONS: Record<MotionStyle, string> = {
  calm: "Mengalir lembut dan tenang",
  playful: "Lincah dengan pantulan ringan",
  cinematic: "Perlahan dengan kesan dramatis",
};

/**
 * Pemilih 5 preset tema warna resmi dan 3 gaya gerak untuk gift.
 */
export function ThemePicker({
  value,
  onChange,
  syncMotionOnPresetChange = true,
  id,
}: ThemePickerProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const presetLegendId = `${baseId}-preset-legend`;
  const motionLegendId = `${baseId}-motion-legend`;

  const handleSelectPreset = (nextPresetId: ThemePresetId) => {
    const isSamePreset = value.presetId === nextPresetId;
    const nextMotion =
      !isSamePreset && syncMotionOnPresetChange
        ? THEME_PRESETS[nextPresetId].defaultMotion
        : value.motion;

    onChange({
      presetId: nextPresetId,
      motion: nextMotion,
    });
  };

  const handleSelectMotion = (nextMotion: MotionStyle) => {
    onChange({
      presetId: value.presetId,
      motion: nextMotion,
    });
  };

  return (
    <div id={baseId} className="space-y-6">
      <fieldset className="space-y-3" aria-labelledby={presetLegendId}>
        <legend
          id={presetLegendId}
          className="text-sm font-semibold text-[var(--text)]"
        >
          Pilih Preset Warna (5 Tema)
        </legend>
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          Seluruh teks dan tombol pada lima preset ini menjaga kontras yang nyaman dibaca di ponsel.
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {THEME_PRESET_IDS.map((presetId) => {
            const preset = THEME_PRESETS[presetId];
            const isSelected = value.presetId === presetId;
            const defaultMotionLabel =
              MOTION_CONFIGS[preset.defaultMotion].label;
            const swatchBorderColor = preset.isDark
              ? "rgba(255, 255, 255, 0.22)"
              : "rgba(0, 0, 0, 0.14)";

            return (
              <button
                key={presetId}
                type="button"
                onClick={() => handleSelectPreset(presetId)}
                aria-pressed={isSelected}
                className={[
                  "flex min-h-[68px] w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  isSelected
                    ? "border-2 border-[var(--primary)] bg-[var(--bg)] text-[var(--text)]"
                    : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold leading-snug text-[var(--text)]">
                      {preset.label}
                    </span>
                    <span className="text-xs font-medium text-[var(--muted)]">
                      Bawaan: {defaultMotionLabel}
                    </span>
                  </div>

                  <p className="text-sm leading-snug text-[var(--muted)]">
                    {preset.kesan}
                  </p>

                  <div
                    aria-hidden="true"
                    className="inline-flex items-center gap-1.5 pt-0.5"
                  >
                    <span
                      className="h-5 w-5 rounded-md"
                      style={{
                        backgroundColor: preset.tokens.bg,
                        border: `1px solid ${swatchBorderColor}`,
                      }}
                    />
                    <span
                      className="h-5 w-5 rounded-md"
                      style={{
                        backgroundColor: preset.tokens.surface,
                        border: `1px solid ${swatchBorderColor}`,
                      }}
                    />
                    <span
                      className="h-5 w-5 rounded-md"
                      style={{
                        backgroundColor: preset.tokens.primary,
                        border: `1px solid ${swatchBorderColor}`,
                      }}
                    />
                    <span
                      className="h-5 w-5 rounded-md"
                      style={{
                        backgroundColor: preset.tokens.accent,
                        border: `1px solid ${swatchBorderColor}`,
                      }}
                    />
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className={[
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                    isSelected
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : "border-[var(--muted)]/70 bg-transparent text-transparent",
                  ].join(" ")}
                >
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-3" aria-labelledby={motionLegendId}>
        <legend
          id={motionLegendId}
          className="text-sm font-semibold text-[var(--text)]"
        >
          Gaya Gerak Animasi
        </legend>
        <p className="text-sm leading-relaxed text-[var(--muted)]">
          Menyesuaikan tempo transisi antar scene. Penerima dengan pengaturan kurangi gerak tetap mendapatkan tampilan tenang.
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {MOTION_STYLES.map((motionStyle) => {
            const config = MOTION_CONFIGS[motionStyle];
            const isSelected = value.motion === motionStyle;

            return (
              <button
                key={motionStyle}
                type="button"
                onClick={() => handleSelectMotion(motionStyle)}
                aria-pressed={isSelected}
                className={[
                  "flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  isSelected
                    ? "border-2 border-[var(--primary)] bg-[var(--bg)] text-[var(--text)]"
                    : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--text)]">
                    {config.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-[var(--muted)]">
                    {MOTION_DESCRIPTIONS[motionStyle]}
                  </span>
                </div>

                {isSelected ? (
                  <span
                    aria-hidden="true"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--on-primary)]"
                  >
                    <Check className="h-3 w-3" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
