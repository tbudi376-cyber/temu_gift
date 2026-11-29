import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  MOTION_CONFIGS,
  MOTION_STYLES,
  resolveTheme,
  THEME_PRESET_IDS,
  THEME_PRESETS,
  type ThemePresetId,
} from "@/lib/themes";

describe("THEME_PRESETS & MOTION_CONFIGS", () => {
  it("mendaftarkan tepat 5 preset resmi dan 3 gaya gerak sesuai docs/TEMPLATES.md §4", () => {
    expect(THEME_PRESET_IDS).toEqual([
      "rose",
      "midnight-gold",
      "sage",
      "sunset",
      "ocean",
    ]);
    expect(Object.keys(THEME_PRESETS)).toEqual([...THEME_PRESET_IDS]);

    expect(MOTION_STYLES).toEqual(["calm", "playful", "cinematic"]);
    expect(Object.keys(MOTION_CONFIGS)).toEqual([...MOTION_STYLES]);

    expect(THEME_PRESETS.rose.defaultMotion).toBe("calm");
    expect(THEME_PRESETS["midnight-gold"].defaultMotion).toBe("cinematic");
    expect(THEME_PRESETS.sage.defaultMotion).toBe("calm");
    expect(THEME_PRESETS.sunset.defaultMotion).toBe("playful");
    expect(THEME_PRESETS.ocean.defaultMotion).toBe("playful");
  });

  it("menghitung rasio kontras WCAG 2.1 dengan benar", () => {
    expect(contrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 4);
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 4);
    expect(contrastRatio("#331D22", "#331D22")).toBeCloseTo(1, 4);
  });

  it("memenuhi kontras WCAG AA (>= 4.5:1) di seluruh 5 preset untuk semua pasangan teks/aksi", () => {
    for (const presetId of THEME_PRESET_IDS) {
      const { tokens } = THEME_PRESETS[presetId];
      const pairs: Array<[string, string, string]> = [
        ["text/bg", tokens.text, tokens.bg],
        ["text/surface", tokens.text, tokens.surface],
        ["muted/bg", tokens.muted, tokens.bg],
        ["muted/surface", tokens.muted, tokens.surface],
        ["onPrimary/primary", tokens.onPrimary, tokens.primary],
        ["primary/bg", tokens.primary, tokens.bg],
        ["primary/surface", tokens.primary, tokens.surface],
      ];

      for (const [label, fg, bg] of pairs) {
        const ratio = contrastRatio(fg, bg);
        expect(
          ratio,
          `${presetId} ${label} (${fg} vs ${bg}) = ${ratio.toFixed(2)}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("resolveTheme", () => {
  it("memberikan fallback aman ke rose + calm saat input kosong, null, atau preset tidak dikenal", () => {
    const fromUndefined = resolveTheme();
    expect(fromUndefined.preset.id).toBe("rose");
    expect(fromUndefined.motion).toBe("calm");
    expect(fromUndefined.tokens).toEqual(THEME_PRESETS.rose.tokens);
    expect(fromUndefined.motionConfig).toEqual(MOTION_CONFIGS.calm);

    const fromNull = resolveTheme(null);
    expect(fromNull.preset.id).toBe("rose");
    expect(fromNull.motion).toBe("calm");

    const fromUnknown = resolveTheme({
      presetId: "neon-slop" as ThemePresetId,
    });
    expect(fromUnknown.preset.id).toBe("rose");
    expect(fromUnknown.motion).toBe("calm");
  });

  it("menggunakan defaultMotion dari preset saat motion tidak disetel atau tidak valid", () => {
    const midnight = resolveTheme({ presetId: "midnight-gold" });
    expect(midnight.preset.id).toBe("midnight-gold");
    expect(midnight.motion).toBe("cinematic");
    expect(midnight.motionConfig).toEqual(MOTION_CONFIGS.cinematic);

    const sunset = resolveTheme({
      presetId: "sunset",
      motion: "unknown" as never,
    });
    expect(sunset.preset.id).toBe("sunset");
    expect(sunset.motion).toBe("playful");
  });

  it("mengizinkan override motion yang valid dan menyertakan CSS variables lengkap", () => {
    const oceanCalm = resolveTheme({ presetId: "ocean", motion: "calm" });
    expect(oceanCalm.preset.id).toBe("ocean");
    expect(oceanCalm.motion).toBe("calm");
    expect(oceanCalm.motionConfig).toEqual(MOTION_CONFIGS.calm);
    expect(oceanCalm.cssVars["--bg"]).toBe(THEME_PRESETS.ocean.tokens.bg);
    expect(oceanCalm.cssVars["--surface"]).toBe(
      THEME_PRESETS.ocean.tokens.surface,
    );
    expect(oceanCalm.cssVars["--text"]).toBe(THEME_PRESETS.ocean.tokens.text);
    expect(oceanCalm.cssVars["--muted"]).toBe(THEME_PRESETS.ocean.tokens.muted);
    expect(oceanCalm.cssVars["--primary"]).toBe(
      THEME_PRESETS.ocean.tokens.primary,
    );
    expect(oceanCalm.cssVars["--on-primary"]).toBe(
      THEME_PRESETS.ocean.tokens.onPrimary,
    );
    expect(oceanCalm.cssVars["--accent"]).toBe(
      THEME_PRESETS.ocean.tokens.accent,
    );
    expect(oceanCalm.cssVars["--border"]).toBe(
      THEME_PRESETS.ocean.tokens.border,
    );
  });
});
