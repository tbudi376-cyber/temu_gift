export const THEME_PRESET_IDS = [
  "rose",
  "midnight-gold",
  "sage",
  "sunset",
  "ocean",
] as const;

export type ThemePresetId = (typeof THEME_PRESET_IDS)[number];

export const MOTION_STYLES = ["calm", "playful", "cinematic"] as const;

export type MotionStyle = (typeof MOTION_STYLES)[number];

export interface GiftThemeConfig {
  presetId: ThemePresetId;
  motion: MotionStyle;
}

export interface ThemeTokens {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  border: string;
}

export interface MotionConfig {
  id: MotionStyle;
  label: string;
  durationSec: number;
  staggerSec: number;
  ease: readonly [number, number, number, number];
}

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  kesan: string;
  defaultMotion: MotionStyle;
  isDark: boolean;
  tokens: ThemeTokens;
}

export interface ResolvedTheme {
  preset: ThemePreset;
  tokens: ThemeTokens;
  motion: MotionStyle;
  motionConfig: MotionConfig;
  cssVars: Record<string, string>;
}

export const MOTION_CONFIGS: Record<MotionStyle, MotionConfig> = {
  calm: {
    id: "calm",
    label: "Tenang",
    durationSec: 0.7,
    staggerSec: 0.14,
    ease: [0.22, 1, 0.36, 1],
  },
  playful: {
    id: "playful",
    label: "Ceria",
    durationSec: 0.5,
    staggerSec: 0.08,
    ease: [0.34, 1.56, 0.64, 1],
  },
  cinematic: {
    id: "cinematic",
    label: "Sinematik",
    durationSec: 0.95,
    staggerSec: 0.18,
    ease: [0.16, 1, 0.3, 1],
  },
};

export const THEME_PRESETS: Record<ThemePresetId, ThemePreset> = {
  rose: {
    id: "rose",
    label: "Rose",
    kesan: "hangat, romantis, lembut",
    defaultMotion: "calm",
    isDark: false,
    tokens: {
      bg: "#FDF7F5",
      surface: "#FFFFFF",
      text: "#331D22",
      muted: "#6E4B53",
      primary: "#A63A50",
      onPrimary: "#FFFFFF",
      accent: "#C96A5B",
      border: "#EEDBD6",
    },
  },
  "midnight-gold": {
    id: "midnight-gold",
    label: "Midnight Gold",
    kesan: "mewah, sinematik, gelap + emas",
    defaultMotion: "cinematic",
    isDark: true,
    tokens: {
      bg: "#12131A",
      surface: "#1B1D27",
      text: "#F6EFE2",
      muted: "#B9B2A3",
      primary: "#D9A84E",
      onPrimary: "#14120D",
      accent: "#E7C47A",
      border: "#2F3242",
    },
  },
  sage: {
    id: "sage",
    label: "Sage",
    kesan: "tenang, natural",
    defaultMotion: "calm",
    isDark: false,
    tokens: {
      bg: "#F4F7F2",
      surface: "#FFFFFF",
      text: "#1F2E24",
      muted: "#4B6152",
      primary: "#356348",
      onPrimary: "#FFFFFF",
      accent: "#7B9E6B",
      border: "#D9E3D6",
    },
  },
  sunset: {
    id: "sunset",
    label: "Sunset",
    kesan: "hangat ceria, jingga-merah muda",
    defaultMotion: "playful",
    isDark: false,
    tokens: {
      bg: "#FFF7F0",
      surface: "#FFFFFF",
      text: "#362018",
      muted: "#754C3F",
      primary: "#B8472A",
      onPrimary: "#FFFFFF",
      accent: "#D97B48",
      border: "#F2DDD0",
    },
  },
  ocean: {
    id: "ocean",
    label: "Ocean",
    kesan: "segar, biru lembut",
    defaultMotion: "playful",
    isDark: false,
    tokens: {
      bg: "#F3F8FB",
      surface: "#FFFFFF",
      text: "#152B3B",
      muted: "#436178",
      primary: "#1E5F8A",
      onPrimary: "#FFFFFF",
      accent: "#3B8EA5",
      border: "#D3E3EE",
    },
  },
};

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, "");
  const normalized =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : cleaned;

  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error(`Format warna hex tidak valid: ${hex}`);
  }

  const r = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const g = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const b = Number.parseInt(normalized.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Menghitung rasio kontras WCAG 2.1 antara dua warna hex (#RRGGBB atau #RGB).
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function isThemePresetId(value: unknown): value is ThemePresetId {
  return (
    typeof value === "string" &&
    (THEME_PRESET_IDS as readonly string[]).includes(value)
  );
}

function isMotionStyle(value: unknown): value is MotionStyle {
  return (
    typeof value === "string" &&
    (MOTION_STYLES as readonly string[]).includes(value)
  );
}

/**
 * Menyelesaikan konfigurasi tema gift menjadi preset, gaya gerak, dan CSS variables
 * dengan fallback aman ke preset `rose` bila input kosong atau tidak dikenal.
 */
export function resolveTheme(
  config?: Partial<GiftThemeConfig> | null,
): ResolvedTheme {
  const presetId: ThemePresetId = isThemePresetId(config?.presetId)
    ? config.presetId
    : "rose";
  const preset = THEME_PRESETS[presetId];
  const motion: MotionStyle = isMotionStyle(config?.motion)
    ? config.motion
    : preset.defaultMotion;
  const motionConfig = MOTION_CONFIGS[motion];
  const { tokens } = preset;

  return {
    preset,
    tokens,
    motion,
    motionConfig,
    cssVars: {
      "--bg": tokens.bg,
      "--surface": tokens.surface,
      "--text": tokens.text,
      "--muted": tokens.muted,
      "--primary": tokens.primary,
      "--on-primary": tokens.onPrimary,
      "--accent": tokens.accent,
      "--border": tokens.border,
    },
  };
}
