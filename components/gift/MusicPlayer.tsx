"use client";

import { useEffect, useRef, useState } from "react";
import { Music, Pause, Play, X } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import type { GiftMusicConfig, PublicMusicTrack } from "@/lib/api/types";
import { validateAndNormalizeEmbedUrl } from "@/lib/embed";

export const GIFT_MUSIC_START_EVENT = "temuwaktu:gift-music-start";

/**
 * Memancarkan event sinkron di dalam call-stack interaksi klik pengguna
 * agar pemutar musik mode `library` dapat memanggil `audioEl.play()` langsung
 * sesuai kebijakan autoplay browser mobile (termasuk iOS Safari).
 */
export function requestStartGiftMusic(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(GIFT_MUSIC_START_EVENT));
}

export interface LibraryAutoStartState {
  hasAutoStartAttempted: boolean;
  hasUserControlled: boolean;
  hasMediaError: boolean;
  isAutoStarting: boolean;
}

export interface PlayableAudioLike {
  paused: boolean;
  play: () => Promise<void> | void;
}

/**
 * Mencoba memulai pemutaran musik mode `library` satu kali secara sinkron.
 * Gagal dengan tenang bila browser menolak autoplay atau audio bermasalah.
 */
export function triggerLibraryMusicAutoStart(
  audioEl: PlayableAudioLike | null,
  state: LibraryAutoStartState,
  callbacks: {
    onStarted: () => void;
    onSilentFailure: () => void;
  },
): boolean {
  if (
    state.hasAutoStartAttempted ||
    state.hasUserControlled ||
    state.hasMediaError
  ) {
    return false;
  }

  state.hasAutoStartAttempted = true;
  if (!audioEl || !audioEl.paused) {
    return false;
  }

  state.isAutoStarting = true;
  try {
    const result = audioEl.play();
    if (result && typeof result.then === "function") {
      result.then(
        () => {
          state.isAutoStarting = false;
          callbacks.onStarted();
        },
        () => {
          state.isAutoStarting = false;
          callbacks.onSilentFailure();
        },
      );
    } else {
      state.isAutoStarting = false;
      callbacks.onStarted();
    }
    return true;
  } catch {
    state.isAutoStarting = false;
    callbacks.onSilentFailure();
    return false;
  }
}

export interface MusicPlayerProps {
  music: GiftMusicConfig;
  musicTrack?: PublicMusicTrack | null;
}

/**
 * Kontrol musik latar mengambang (library MP3 lokal atau embed Spotify/YouTube).
 * Tidak pernah memutar audio otomatis maupun memuat iframe sebelum interaksi pengguna.
 */
export function MusicPlayer({ music, musicTrack }: MusicPlayerProps) {
  if (music.mode === "none") {
    return null;
  }

  if (music.mode === "library") {
    if (!musicTrack?.filePath) {
      return null;
    }
    return <LibraryMusicPlayer key={musicTrack.trackId} track={musicTrack} />;
  }

  if (music.mode === "embed") {
    const validation = validateAndNormalizeEmbedUrl(music.embedUrl ?? "");
    if (!validation.ok) {
      return null;
    }
    return (
      <EmbedMusicPlayer
        key={validation.embedUrl}
        provider={validation.provider}
        embedUrl={validation.embedUrl}
      />
    );
  }

  return null;
}

function LibraryMusicPlayer({ track }: { track: PublicMusicTrack }) {
  const theme = useGiftTheme();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoStartStateRef = useRef<LibraryAutoStartState>({
    hasAutoStartAttempted: false,
    hasUserControlled: false,
    hasMediaError: false,
    isAutoStarting: false,
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    autoStartStateRef.current.hasMediaError = false;
    autoStartStateRef.current.isAutoStarting = false;
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, [track.filePath]);

  useEffect(() => {
    const handleAutoStart = () => {
      triggerLibraryMusicAutoStart(audioRef.current, autoStartStateRef.current, {
        onStarted: () => {
          setIsPlaying(true);
          setStatusMessage(null);
        },
        onSilentFailure: () => {
          setIsPlaying(false);
        },
      });
    };

    window.addEventListener(GIFT_MUSIC_START_EVENT, handleAutoStart);
    return () => {
      window.removeEventListener(GIFT_MUSIC_START_EVENT, handleAutoStart);
    };
  }, []);

  const handleTogglePlay = async () => {
    const audioEl = audioRef.current;
    if (!audioEl) {
      return;
    }

    autoStartStateRef.current.hasUserControlled = true;
    autoStartStateRef.current.hasAutoStartAttempted = true;
    autoStartStateRef.current.isAutoStarting = false;

    if (isPlaying) {
      audioEl.pause();
      setIsPlaying(false);
      setStatusMessage(null);
      return;
    }

    setStatusMessage(null);
    try {
      await audioEl.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      if (!autoStartStateRef.current.hasMediaError && audioEl.error === null) {
        setStatusMessage("Ketuk sekali lagi untuk memutar musik.");
      } else {
        setStatusMessage("Lagu tidak dapat diputar saat ini.");
      }
    }
  };

  const handleAudioError = () => {
    autoStartStateRef.current.hasMediaError = true;
    setIsPlaying(false);
    if (autoStartStateRef.current.isAutoStarting) {
      autoStartStateRef.current.isAutoStarting = false;
      return;
    }
    setStatusMessage("Lagu tidak dapat diputar saat ini.");
  };

  const floatingToneClass = theme.preset.isDark
    ? "border-[var(--muted)]/45 shadow-lg shadow-black/40"
    : "border-[var(--border)] shadow-md";

  return (
    <aside
      aria-label="Pemutar musik latar"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2"
    >
      <audio
        ref={audioRef}
        src={track.filePath}
        preload="none"
        loop
        onLoadedMetadata={() => {
          autoStartStateRef.current.hasMediaError = false;
        }}
        onError={handleAudioError}
        onPause={() => setIsPlaying(false)}
        onPlay={() => {
          autoStartStateRef.current.isAutoStarting = false;
          setIsPlaying(true);
        }}
      />

      {statusMessage ? (
        <p
          role="status"
          className={[
            "rounded-xl border bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)]",
            floatingToneClass,
          ].join(" ")}
        >
          {statusMessage}
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleTogglePlay}
        aria-pressed={isPlaying}
        aria-label={
          isPlaying
            ? `Jeda musik ${track.title}`
            : `Putar musik ${track.title}`
        }
        className={[
          "inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-full border bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
          floatingToneClass,
        ].join(" ")}
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--on-primary)]"
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
          )}
        </span>
        <span className="max-w-[160px] truncate">
          {isPlaying ? track.title : "Putar Musik"}
        </span>
      </button>
    </aside>
  );
}

function EmbedMusicPlayer({
  provider,
  embedUrl,
}: {
  provider: "spotify" | "youtube";
  embedUrl: string;
}) {
  const theme = useGiftTheme();
  const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const [hasActivatedEmbed, setHasActivatedEmbed] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  useEffect(() => {
    if (!isPanelOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsPanelOpen(false);
        toggleButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPanelOpen]);

  const providerLabel = provider === "spotify" ? "Spotify" : "YouTube";
  const floatingToneClass = theme.preset.isDark
    ? "border-[var(--muted)]/45 shadow-lg shadow-black/40"
    : "border-[var(--border)] shadow-md";

  const handleTogglePanel = () => {
    if (!hasActivatedEmbed) {
      setHasActivatedEmbed(true);
      setIsPanelOpen(true);
      return;
    }
    setIsPanelOpen((prev) => !prev);
  };

  return (
    <aside
      aria-label="Pemutar musik embed"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex w-[min(340px,calc(100vw-2rem))] flex-col items-end gap-2"
    >
      {hasActivatedEmbed ? (
        <div
          id="embed-music-panel"
          className={[
            "w-full overflow-hidden rounded-2xl border bg-[var(--surface)] p-2.5",
            floatingToneClass,
            isPanelOpen ? "block" : "hidden",
          ].join(" ")}
        >
          <div className="mb-2 flex items-center justify-between gap-2 pl-2">
            <span className="text-xs font-medium text-[var(--muted)]">
              Musik {providerLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsPanelOpen(false);
                toggleButtonRef.current?.focus();
              }}
              aria-label="Tutup panel pemutar musik"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text)] transition-colors hover:bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <iframe
            src={embedUrl}
            title={`Pemutar musik ${providerLabel}`}
            className={
              provider === "spotify"
                ? "h-[152px] w-full rounded-xl border-0"
                : "aspect-video w-full rounded-xl border-0"
            }
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        </div>
      ) : null}

      <button
        ref={toggleButtonRef}
        type="button"
        onClick={handleTogglePanel}
        aria-expanded={isPanelOpen}
        aria-controls={isPanelOpen ? "embed-music-panel" : undefined}
        aria-label={
          isPanelOpen
            ? `Sembunyikan pemutar ${providerLabel}`
            : `Putar Musik dari ${providerLabel}`
        }
        className={[
          "inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-full border bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
          floatingToneClass,
        ].join(" ")}
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-[var(--on-primary)]"
        >
          <Music className="h-3.5 w-3.5" />
        </span>
        <span>{isPanelOpen ? "Sembunyikan" : "Putar Musik"}</span>
      </button>
    </aside>
  );
}
