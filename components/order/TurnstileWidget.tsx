"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import {
  TURNSTILE_SCRIPT_SRC,
  getTurnstileSiteKey,
  isTurnstileEnabled,
} from "@/lib/turnstile";

interface TurnstileRenderOptions {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: (errorCode?: string) => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions,
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export interface TurnstileWidgetProps {
  siteKey?: string;
  theme?: "light" | "dark" | "auto";
  resetKey?: number;
  onTokenChange: (token: string) => void;
  className?: string;
}

let turnstileScriptPromise: Promise<void> | null = null;

/**
 * Memuat skrip resmi Cloudflare Turnstile secara singleton hanya saat site key terisi.
 */
function loadTurnstileScript(): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(
      new Error("Verifikasi keamanan hanya berjalan di peramban."),
    );
  }

  if (window.turnstile) {
    return Promise.resolve();
  }

  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const rejectWithCleanup = (scriptEl: HTMLScriptElement, msg: string) => {
      scriptEl.dataset.turnstileFailed = "true";
      turnstileScriptPromise = null;
      reject(new Error(msg));
    };

    const attachScriptListeners = (scriptEl: HTMLScriptElement) => {
      scriptEl.addEventListener(
        "load",
        () => {
          scriptEl.dataset.turnstileLoaded = "true";
          if (window.turnstile) {
            resolve();
          } else {
            rejectWithCleanup(
              scriptEl,
              "Verifikasi keamanan belum siap. Ketuk Muat Ulang Verifikasi lalu coba lagi.",
            );
          }
        },
        { once: true },
      );

      scriptEl.addEventListener(
        "error",
        () => {
          rejectWithCleanup(
            scriptEl,
            "Gagal memuat verifikasi keamanan. Periksa koneksi internet atau pemblokir skrip lalu coba lagi.",
          );
        },
        { once: true },
      );
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    );

    if (existingScript) {
      if (existingScript.dataset.turnstileFailed === "true") {
        existingScript.remove();
      } else if (existingScript.dataset.turnstileLoaded === "true") {
        if (window.turnstile) {
          resolve();
          return;
        }
        existingScript.remove();
      } else {
        attachScriptListeners(existingScript);
        return;
      }
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;

    attachScriptListeners(script);
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

/**
 * Widget Cloudflare Turnstile opsional (render=explicit).
 * Mengembalikan null tanpa memuat skrip eksternal apa pun bila site key kosong.
 */
export function TurnstileWidget({
  siteKey,
  theme = "auto",
  resetKey = 0,
  onTokenChange,
  className,
}: TurnstileWidgetProps) {
  const resolvedSiteKey = getTurnstileSiteKey(siteKey);
  const enabled = isTurnstileEnabled(resolvedSiteKey);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const prevResetKeyRef = useRef(resetKey);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadAttempt, setReloadAttempt] = useState(0);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!enabled || !containerRef.current) {
      return;
    }

    let cancelled = false;
    const container = containerRef.current;

    void loadTurnstileScript()
      .then(() => {
        if (cancelled || !container || !window.turnstile) {
          return;
        }
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Abaikan bila widget lama sudah dilepas dari DOM.
          }
          widgetIdRef.current = null;
        }

        onTokenChangeRef.current("");
        setLoadError(null);
        widgetIdRef.current = window.turnstile.render(container, {
          sitekey: resolvedSiteKey,
          theme,
          callback: (token) => {
            setLoadError(null);
            onTokenChangeRef.current(token);
          },
          "expired-callback": () => {
            onTokenChangeRef.current("");
          },
          "error-callback": () => {
            onTokenChangeRef.current("");
            setLoadError(
              "Verifikasi keamanan mengalami kendala. Ketuk Muat Ulang Verifikasi lalu coba lagi.",
            );
          },
        });
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        const message =
          err instanceof Error && err.message.trim().length > 0
            ? err.message
            : "Gagal memuat verifikasi keamanan. Periksa koneksi internet lalu coba lagi.";
        onTokenChangeRef.current("");
        setLoadError(message);
      });

    return () => {
      cancelled = true;
      const activeWidgetId = widgetIdRef.current;
      widgetIdRef.current = null;
      if (activeWidgetId && window.turnstile) {
        try {
          window.turnstile.remove(activeWidgetId);
        } catch {
          // Abaikan error pembersihan saat widget sudah tidak ada di DOM.
        }
      }
      onTokenChangeRef.current("");
    };
  }, [enabled, resolvedSiteKey, theme, reloadAttempt]);

  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) {
      return;
    }
    prevResetKeyRef.current = resetKey;

    if (!enabled) {
      return;
    }

    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Abaikan bila widget belum siap atau sudah terlepas.
      }
      setLoadError(null);
      onTokenChangeRef.current("");
    }
  }, [enabled, resetKey]);

  if (!enabled) {
    return null;
  }

  return (
    <div className={className}>
      <div
        ref={containerRef}
        className={loadError ? "hidden" : "min-h-[65px] max-w-full overflow-x-auto"}
      />
      {loadError ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-3 text-sm text-[var(--text)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
              aria-hidden="true"
            />
            <span className="min-w-0 break-words leading-relaxed">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoadError(null);
              setReloadAttempt((n) => n + 1);
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Muat Ulang Verifikasi</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
