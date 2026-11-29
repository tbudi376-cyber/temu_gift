"use client";

import { useEffect, useRef, useState } from "react";
import { Music, Pause, Play, X } from "lucide-react";
import { useGiftTheme } from "@/components/gift/ThemeProvider";
import type { GiftMusicConfig, PublicMusicTrack } from "@/lib/api/types";
import { validateAndNormalizeEmbedUrl } from "@/lib/embed";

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
  const [isPlaying, setIsPlaying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, [track.filePath]);

  const handleTogglePlay = async () => {
    const audioEl = audioRef.current;
    if (!audioEl) {
      return;
    }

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
      setStatusMessage("Ketuk sekali lagi untuk memutar musik.");
    }
  };

  const handleAudioError = () => {
    setIsPlaying(false);
    setStatusMessage("Lagu tidak dapat diputar saat ini.");
  };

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
        onError={handleAudioError}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      {statusMessage ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)]"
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
          "inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
          theme.preset.isDark ? "" : "shadow-md",
        ]
          .filter(Boolean)
          .join(" ")}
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
  const [hasActivatedEmbed, setHasActivatedEmbed] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const providerLabel = provider === "spotify" ? "Spotify" : "YouTube";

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
          className={[
            "w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5",
            theme.preset.isDark ? "" : "shadow-lg",
            isPanelOpen ? "block" : "hidden",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className="mb-2 flex items-center justify-between gap-2 pl-2">
            <span className="text-xs font-medium text-[var(--muted)]">
              Musik {providerLabel}
            </span>
            <button
              type="button"
              onClick={() => setIsPanelOpen(false)}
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
        type="button"
        onClick={handleTogglePanel}
        aria-expanded={isPanelOpen}
        aria-label={
          isPanelOpen
            ? `Sembunyikan pemutar ${providerLabel}`
            : `Putar Musik dari ${providerLabel}`
        }
        className={[
          "inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
          theme.preset.isDark ? "" : "shadow-md",
        ]
          .filter(Boolean)
          .join(" ")}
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
