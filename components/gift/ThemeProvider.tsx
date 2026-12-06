"use client";

import {
  createContext,
  useContext,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  resolveTheme,
  type GiftThemeConfig,
  type ResolvedTheme,
} from "@/lib/themes";

const DEFAULT_RESOLVED_THEME: ResolvedTheme = resolveTheme(null);

const GiftThemeContext = createContext<ResolvedTheme>(DEFAULT_RESOLVED_THEME);

export interface ThemeProviderProps {
  theme?: Partial<GiftThemeConfig> | null;
  children: ReactNode;
  className?: string;
}

/**
 * Menyuntikkan CSS variables tema gift dan menyediakan konteks tema/gerak
 * ke seluruh scene serta kontrol pemutar di dalamnya.
 */
export function ThemeProvider({
  theme,
  children,
  className,
}: ThemeProviderProps) {
  const presetId = theme?.presetId;
  const motion = theme?.motion;

  const resolved = useMemo(
    () => resolveTheme({ presetId, motion }),
    [presetId, motion],
  );

  return (
    <GiftThemeContext.Provider value={resolved}>
      <div
        style={
          {
            ...resolved.cssVars,
            colorScheme: resolved.preset.isDark ? "dark" : "light",
          } as CSSProperties
        }
        data-theme={resolved.preset.id}
        data-motion={resolved.motion}
        className={[
          "min-h-[100dvh] overflow-x-clip bg-[var(--bg)] text-[var(--text)] transition-colors duration-300 motion-reduce:transition-none selection:bg-[var(--primary)] selection:text-[var(--on-primary)]",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </div>
    </GiftThemeContext.Provider>
  );
}

/**
 * Mengambil tema gift yang sedang aktif dari ThemeProvider terdekat.
 */
export function useGiftTheme(): ResolvedTheme {
  return useContext(GiftThemeContext);
}
