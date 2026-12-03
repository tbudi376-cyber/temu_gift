"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Link2,
  Music,
  Pause,
  Play,
  VolumeX,
  X,
} from "lucide-react";
import type { GiftMusicConfig, PublicMusicTrack } from "@/lib/api/types";
import { validateAndNormalizeEmbedUrl } from "@/lib/embed";

export interface MusicPickerProps {
  value: GiftMusicConfig;
  onChange: (next: GiftMusicConfig) => void;
  tracks: PublicMusicTrack[];
  id?: string;
}

type MusicMode = GiftMusicConfig["mode"];

const MUSIC_MODE_OPTIONS: ReadonlyArray<{
  mode: MusicMode;
  label: string;
}> = [
  { mode: "none", label: "Tanpa Musik" },
  { mode: "library", label: "Lagu Pilihan" },
  { mode: "embed", label: "Tautan Spotify / YouTube" },
];

function formatDurationSec(durationSec: number): string {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return "";
  }
  const rounded = Math.round(durationSec);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Pemilih musik latar dengan 3 mode (tanpa musik, pustaka berlisensi, dan embed Spotify/YouTube).
 */
export function MusicPicker({
  value,
  onChange,
  tracks,
  id,
}: MusicPickerProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const modeLegendId = `${baseId}-mode-legend`;
  const embedInputId = `${baseId}-embed-url`;
  const embedHelpId = `${baseId}-embed-help`;
  const embedStatusId = `${baseId}-embed-status`;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playSeqRef = useRef(0);
  const [lastLibraryTrackId, setLastLibraryTrackId] = useState(
    value.mode === "library" ? (value.trackId ?? "") : "",
  );
  const [lastEmbedUrl, setLastEmbedUrl] = useState(
    value.mode === "embed" ? (value.embedUrl ?? "") : "",
  );
  const [rawEmbedOverride, setRawEmbedOverride] = useState<{
    baseValue: string;
    text: string;
  } | null>(null);

  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const activeTracks = useMemo(
    () => tracks.filter((track) => track.isActive !== false),
    [tracks],
  );

  const externalEmbedUrl =
    value.mode === "embed" ? (value.embedUrl ?? "") : "";
  const embedInputValue =
    rawEmbedOverride && rawEmbedOverride.baseValue === externalEmbedUrl
      ? rawEmbedOverride.text
      : externalEmbedUrl;

  const stopPreviewAudio = () => {
    playSeqRef.current += 1;
    const audioEl = audioRef.current;
    if (audioEl) {
      audioEl.pause();
      try {
        audioEl.currentTime = 0;
      } catch {
        // Abaikan jika media belum siap direset
      }
    }
    setIsPreviewPlaying(false);
    setPreviewTrackId(null);
    setPreviewError(null);
  };

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      playSeqRef.current += 1;
      if (audioEl) {
        audioEl.pause();
      }
    };
  }, []);

  useEffect(() => {
    if (value.mode !== "library") {
      playSeqRef.current += 1;
      audioRef.current?.pause();
    }
  }, [value.mode]);

  const handleModeChange = (nextMode: MusicMode) => {
    if (value.mode === "library" && value.trackId) {
      setLastLibraryTrackId(value.trackId);
    } else if (value.mode === "embed" && value.embedUrl) {
      setLastEmbedUrl(value.embedUrl);
    }

    if (nextMode !== "library") {
      stopPreviewAudio();
    }

    if (nextMode === "none") {
      onChange({ mode: "none" });
      return;
    }

    if (nextMode === "library") {
      const preservedTrackId =
        value.mode === "library" && value.trackId
          ? value.trackId
          : lastLibraryTrackId;
      const validTrackId = activeTracks.some(
        (track) => track.trackId === preservedTrackId,
      )
        ? preservedTrackId
        : (activeTracks[0]?.trackId ?? "");

      if (validTrackId) {
        setLastLibraryTrackId(validTrackId);
      }
      onChange({ mode: "library", trackId: validTrackId });
      return;
    }

    const nextEmbed =
      value.mode === "embed" ? (value.embedUrl ?? "") : lastEmbedUrl;
    onChange({ mode: "embed", embedUrl: nextEmbed });
  };

  const handleSelectTrack = (trackId: string) => {
    setLastLibraryTrackId(trackId);
    onChange({ mode: "library", trackId });
  };

  const handleTogglePreview = async (track: PublicMusicTrack) => {
    const audioEl = audioRef.current;
    if (!audioEl || !track.filePath) {
      setPreviewError("Berkas pratinjau untuk lagu ini belum tersedia.");
      return;
    }

    if (previewTrackId === track.trackId && isPreviewPlaying) {
      playSeqRef.current += 1;
      audioEl.pause();
      try {
        audioEl.currentTime = 0;
      } catch {
        // Abaikan jika media belum siap direset
      }
      setIsPreviewPlaying(false);
      setPreviewTrackId(null);
      setPreviewError(null);
      return;
    }

    const seq = ++playSeqRef.current;
    setPreviewError(null);
    const isSwitchingTrack = audioEl.getAttribute("src") !== track.filePath;
    if (isSwitchingTrack) {
      audioEl.pause();
      audioEl.src = track.filePath;
    }
    try {
      audioEl.currentTime = 0;
    } catch {
      // Abaikan jika metadata audio belum dimuat
    }

    setPreviewTrackId(track.trackId);
    try {
      await audioEl.play();
      if (seq !== playSeqRef.current) {
        return;
      }
      setIsPreviewPlaying(true);
    } catch (err) {
      if (
        seq !== playSeqRef.current ||
        (err as { name?: string })?.name === "AbortError"
      ) {
        return;
      }
      setIsPreviewPlaying(false);
      setPreviewError(
        "Pratinjau lagu gagal diputar di peramban ini. Anda tetap bisa memilih lagu atau mencoba tautan embed.",
      );
    }
  };

  const handleEmbedInputChange = (nextRaw: string) => {
    const trimmed = nextRaw.trim();
    if (!trimmed) {
      setLastEmbedUrl("");
      setRawEmbedOverride({ baseValue: "", text: nextRaw });
      onChange({ mode: "embed", embedUrl: "" });
      return;
    }

    const validation = validateAndNormalizeEmbedUrl(nextRaw);
    const syncedValue = validation.ok ? validation.embedUrl : nextRaw;
    setLastEmbedUrl(syncedValue);
    setRawEmbedOverride({ baseValue: syncedValue, text: nextRaw });
    onChange({ mode: "embed", embedUrl: syncedValue });
  };

  const handleClearEmbedInput = () => {
    setLastEmbedUrl("");
    setRawEmbedOverride({ baseValue: "", text: "" });
    onChange({ mode: "embed", embedUrl: "" });
  };

  const embedValidation = useMemo(() => {
    if (value.mode !== "embed") {
      return null;
    }
    if (embedInputValue.trim().length === 0) {
      return null;
    }
    return validateAndNormalizeEmbedUrl(embedInputValue);
  }, [value.mode, embedInputValue]);

  return (
    <div id={baseId} className="space-y-4">
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setIsPreviewPlaying(true)}
        onPause={() => setIsPreviewPlaying(false)}
        onEnded={() => {
          setIsPreviewPlaying(false);
          setPreviewTrackId(null);
        }}
        onError={() => {
          setIsPreviewPlaying(false);
          setPreviewError(
            "Pratinjau audio tidak dapat dimuat saat ini. Periksa koneksi Anda atau pilih lagu lain.",
          );
        }}
      />

      <fieldset className="space-y-2.5" aria-labelledby={modeLegendId}>
        <legend
          id={modeLegendId}
          className="text-sm font-semibold text-[var(--text)]"
        >
          Sumber Musik Latar
        </legend>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {MUSIC_MODE_OPTIONS.map(({ mode, label }) => {
            const isSelected = value.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleModeChange(mode)}
                aria-pressed={isSelected}
                className={[
                  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                  isSelected
                    ? "border-2 border-[var(--primary)] bg-[var(--bg)] text-[var(--text)]"
                    : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                ].join(" ")}
              >
                {mode === "none" ? (
                  <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : mode === "library" ? (
                  <Music className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {value.mode === "none" ? (
        <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm leading-relaxed text-[var(--muted)]">
          Gift akan dibuka dengan suasana hening tanpa pemutar musik latar.
        </p>
      ) : null}

      {value.mode === "library" ? (
        <div className="space-y-3">
          {activeTracks.length === 0 ? (
            <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text)]">
                  Daftar lagu pilihan belum tersedia saat ini
                </p>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  Pustaka lagu bebas hak cipta sedang dilengkapi. Anda tetap bisa memakai mode Tautan Spotify / YouTube atau memilih Tanpa Musik.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleModeChange("embed")}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--primary)] bg-[var(--primary)] px-4 py-2 text-sm font-medium text-[var(--on-primary)] transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  Pakai Tautan Spotify / YouTube
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange("none")}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--muted)]/70 bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:border-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  Pilih Tanpa Musik
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-sm text-[var(--muted)]">
                Pilih satu lagu di bawah ini. Ketuk tombol putar untuk mendengarkan pratinjau.
              </p>

              <ul className="space-y-2">
                {activeTracks.map((track) => {
                  const isSelected = value.trackId === track.trackId;
                  const isThisPlaying =
                    previewTrackId === track.trackId && isPreviewPlaying;
                  const durationLabel = formatDurationSec(track.durationSec);
                  const artistLabel = track.artist.trim();
                  const moodLabel = track.mood.trim();

                  return (
                    <li
                      key={track.trackId}
                      className={[
                        "flex flex-col gap-2 rounded-xl border p-2.5 transition-colors sm:flex-row sm:items-center",
                        isSelected
                          ? "border-2 border-[var(--primary)] bg-[var(--bg)]"
                          : "border-[var(--muted)]/70 bg-[var(--surface)]",
                      ].join(" ")}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTrack(track.trackId)}
                        aria-pressed={isSelected}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                      >
                        <span
                          aria-hidden="true"
                          className={[
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                            isSelected
                              ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                              : "border-[var(--muted)]/70 bg-transparent text-transparent",
                          ].join(" ")}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-base font-medium text-[var(--text)]">
                              {track.title}
                            </span>
                            {isThisPlaying ? (
                              <span
                                aria-live="polite"
                                className="inline-flex items-center rounded-md bg-[var(--primary)] px-2 py-0.5 text-xs font-semibold text-[var(--on-primary)]"
                              >
                                Sedang diputar
                              </span>
                            ) : null}
                          </span>
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]">
                            {artistLabel ? <span>{artistLabel}</span> : null}
                            {moodLabel ? (
                              <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-medium text-[var(--text)]">
                                {moodLabel}
                              </span>
                            ) : null}
                            {durationLabel ? (
                              <span className="font-mono">{durationLabel}</span>
                            ) : null}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          void handleTogglePreview(track);
                        }}
                        disabled={!track.filePath}
                        aria-pressed={isThisPlaying}
                        aria-label={
                          isThisPlaying
                            ? `Hentikan pratinjau ${track.title}`
                            : `Putar pratinjau ${track.title}`
                        }
                        className={[
                          "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50",
                          isThisPlaying
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                            : "border-[var(--muted)]/70 bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]",
                        ].join(" ")}
                      >
                        {isThisPlaying ? (
                          <>
                            <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Hentikan</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Putar</span>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              {previewError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <span>{previewError}</span>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {value.mode === "embed" ? (
        <div className="space-y-2.5">
          <label
            htmlFor={embedInputId}
            className="block text-sm font-medium text-[var(--text)]"
          >
            Tautan Spotify atau YouTube
          </label>

          <div className="relative flex items-center">
            <input
              id={embedInputId}
              type="url"
              inputMode="url"
              value={embedInputValue}
              onChange={(event) => handleEmbedInputChange(event.target.value)}
              placeholder="https://open.spotify.com/track/... atau https://youtu.be/..."
              aria-invalid={embedValidation !== null && !embedValidation.ok}
              aria-describedby={`${embedHelpId} ${embedStatusId}`}
              className={[
                "min-h-[48px] w-full rounded-xl border bg-[var(--bg)] py-3 pr-12 pl-4 text-base text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]",
                embedValidation !== null && !embedValidation.ok
                  ? "border-[var(--primary)]"
                  : "border-[var(--muted)]/70",
              ].join(" ")}
            />
            {embedInputValue.length > 0 ? (
              <button
                type="button"
                onClick={handleClearEmbedInput}
                aria-label="Hapus tautan musik"
                className="absolute right-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <p id={embedHelpId} className="text-xs leading-relaxed text-[var(--muted)]">
            Mendukung tautan Spotify (track, album, playlist) serta YouTube / YouTube Music. Pemutar baru dimuat setelah penerima mengetuk tombol musik.
          </p>

          <div id={embedStatusId} aria-live="polite">
            {embedValidation?.ok ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
                <Check
                  className="h-4 w-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <span className="rounded-md bg-[var(--primary)] px-2 py-0.5 text-xs font-semibold text-[var(--on-primary)]">
                  {embedValidation.provider === "spotify"
                    ? "Spotify"
                    : "YouTube"}
                </span>
                <span className="text-[var(--text)]">
                  Tautan musik valid dan siap dipasang.
                </span>
              </div>
            ) : null}

            {embedValidation && !embedValidation.ok ? (
              <div className="flex items-start gap-2 rounded-xl border border-[var(--primary)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)]">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <span>{embedValidation.error}</span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
