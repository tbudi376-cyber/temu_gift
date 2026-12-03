"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Home,
  Lock,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { MusicPlayer } from "@/components/gift/MusicPlayer";
import { SceneRunner } from "@/components/gift/SceneRunner";
import { ThemeProvider } from "@/components/gift/ThemeProvider";
import {
  UnlockScene,
  type UnlockSubmitResult,
} from "@/components/gift/UnlockScene";
import {
  MOTION_CONFIGS,
  MOTION_STYLES,
  THEME_PRESET_IDS,
  THEME_PRESETS,
  type MotionStyle,
  type ThemePresetId,
} from "@/lib/themes";
import { getTemplate } from "@/templates";
import type { TemplateDefinition } from "@/templates/types";

const DEMO_PASSWORD = "bintang25";
const DEMO_PASSWORD_HINT = "Nama benda langit + tanggal jadian fiktif (bintang25)";

export interface DemoPlayerClientProps {
  templateId: string;
}

/**
 * Pemutar demo interaktif di sisi klien tanpa memanggil endpoint server mana pun.
 */
export function DemoPlayerClient({ templateId }: DemoPlayerClientProps) {
  const template = getTemplate(templateId);
  const initialTheme = template?.defaultTheme ?? {
    presetId: "rose" as ThemePresetId,
    motion: THEME_PRESETS.rose.defaultMotion,
  };

  const [presetId, setPresetId] = useState<ThemePresetId>(initialTheme.presetId);
  const [motion, setMotion] = useState<MotionStyle>(initialTheme.motion);
  const [isToolbarOpen, setIsToolbarOpen] = useState(false);
  const [isLockPreviewActive, setIsLockPreviewActive] = useState(false);
  const [runnerKey, setRunnerKey] = useState(0);
  const toolbarToggleRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isToolbarOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsToolbarOpen(false);
        toolbarToggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isToolbarOpen]);

  if (!template) {
    return (
      <ThemeProvider>
        <main className="mx-auto flex min-h-[100dvh] w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h1 className="font-serif text-2xl font-semibold text-[var(--text)]">
              Demo template tidak ditemukan
            </h1>
            <p className="mt-2 text-base text-[var(--muted)]">
              Template yang diminta belum tersedia di fase ini.
            </p>
            <Link
              href="/"
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-base font-medium text-[var(--on-primary)]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </main>
      </ThemeProvider>
    );
  }

  const activeTheme = { presetId, motion };
  const activePreset = THEME_PRESETS[presetId];

  const handleSelectPreset = (nextPresetId: ThemePresetId) => {
    setPresetId(nextPresetId);
    setMotion(THEME_PRESETS[nextPresetId].defaultMotion);
  };

  const handleRestartDemo = () => {
    setIsLockPreviewActive(false);
    setRunnerKey((prev) => prev + 1);
    setIsToolbarOpen(false);
  };

  const handleDemoUnlock = async (
    password: string,
  ): Promise<UnlockSubmitResult> => {
    if (password.trim() === DEMO_PASSWORD) {
      setIsLockPreviewActive(false);
      return { ok: true };
    }
    return {
      ok: false,
      errorMessage: `Kata sandi demo tidak cocok. Gunakan "${DEMO_PASSWORD}".`,
    };
  };

  return (
    <ThemeProvider theme={activeTheme}>
      {isLockPreviewActive ? (
        <UnlockScene
          hint={DEMO_PASSWORD_HINT}
          recipientName={template.demoContent.recipient.name}
          onSubmitPassword={handleDemoUnlock}
        />
      ) : (
        <>
          <SceneRunner
            key={runnerKey}
            template={
              template as unknown as TemplateDefinition<Record<string, unknown>>
            }
            content={
              template.demoContent as unknown as Record<string, unknown>
            }
            photoUrls={template.demoPhotoUrls}
          />
          <MusicPlayer
            music={template.demoContent.music}
            musicTrack={template.demoMusicTrack ?? null}
          />
        </>
      )}

      <aside
        aria-label="Pengaturan tampilan demo"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-50 flex flex-col items-start gap-2"
      >
        {isToolbarOpen ? (
          <section
            id="demo-toolbar-panel"
            aria-label="Panel kontrol demo"
            className={[
              "max-h-[calc(100dvh-6rem)] w-[min(340px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border bg-[var(--surface)] p-4 text-[var(--text)]",
              activePreset.isDark
                ? "border-[var(--muted)]/45 shadow-xl shadow-black/50"
                : "border-[var(--border)] shadow-lg",
            ].join(" ")}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Mode Demo
                </p>
                <p className="text-sm font-semibold text-[var(--text)]">
                  {template.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsToolbarOpen(false);
                  toolbarToggleRef.current?.focus();
                }}
                aria-label="Tutup panel kontrol demo"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--muted)] transition-colors hover:bg-[var(--bg)] hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--muted)]">
                  Preset Tema (5)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {THEME_PRESET_IDS.map((id) => {
                    const preset = THEME_PRESETS[id];
                    const selected = presetId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectPreset(id)}
                        aria-pressed={selected}
                        className={[
                          "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                          selected
                            ? "border-[var(--primary)] bg-[var(--bg)] text-[var(--text)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--primary)] hover:text-[var(--text)]",
                        ].join(" ")}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--muted)]/40"
                          style={{ backgroundColor: preset.tokens.primary }}
                        />
                        <span className="truncate">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium text-[var(--muted)]">
                  Gaya Gerak (3)
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {MOTION_STYLES.map((style) => {
                    const selected = motion === style;
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setMotion(style)}
                        aria-pressed={selected}
                        className={[
                          "inline-flex min-h-[44px] items-center justify-center rounded-xl border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                          selected
                            ? "border-[var(--primary)] bg-[var(--bg)] text-[var(--text)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--primary)] hover:text-[var(--text)]",
                        ].join(" ")}
                      >
                        {MOTION_CONFIGS[style].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsLockPreviewActive((prev) => !prev);
                    setIsToolbarOpen(false);
                  }}
                  aria-pressed={isLockPreviewActive}
                  className={[
                    "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                    isLockPreviewActive
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--primary)]",
                  ].join(" ")}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isLockPreviewActive
                      ? "Tutup Simulasi Kunci"
                      : "Uji Layar Kunci"}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleRestartDemo}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Mulai Ulang</span>
                  </button>

                  <Link
                    href="/"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                  >
                    <Home className="h-4 w-4" aria-hidden="true" />
                    <span>Beranda</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <button
          ref={toolbarToggleRef}
          type="button"
          onClick={() => setIsToolbarOpen((prev) => !prev)}
          aria-expanded={isToolbarOpen}
          aria-controls={isToolbarOpen ? "demo-toolbar-panel" : undefined}
          aria-label={
            isToolbarOpen ? "Tutup menu Atur Demo" : "Buka menu Atur Demo"
          }
          className={[
            "inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-full border bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
            activePreset.isDark
              ? "border-[var(--muted)]/45 shadow-xl shadow-black/50"
              : "border-[var(--border)] shadow-md",
          ].join(" ")}
        >
          <SlidersHorizontal
            className="h-4 w-4 text-[var(--primary)]"
            aria-hidden="true"
          />
          <span>Atur Demo</span>
        </button>
      </aside>
    </ThemeProvider>
  );
}
