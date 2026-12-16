export type SfxName =
  | "tap"
  | "stamp"
  | "error"
  | "envelopeOpen"
  | "celebrate";

export const SFX_STORAGE_KEY = "temu_gift_sfx_v1";
export const SFX_CHANGE_EVENT = "temuwaktu:sfx-change";

interface WebAudioWindowLike {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  localStorage?: Storage;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
  dispatchEvent?: (event: Event) => boolean;
}

let sharedAudioContext: AudioContext | null = null;
let fallbackEnabled = true;

function getWindowSafe(): WebAudioWindowLike | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window as unknown as WebAudioWindowLike;
}

/**
 * Membaca preferensi efek suara dari localStorage (`temu_gift_sfx_v1`).
 * Aman di SSR maupun saat localStorage diblokir browser.
 */
export function getSfxEnabled(): boolean {
  const win = getWindowSafe();
  if (!win) {
    return true;
  }
  try {
    const raw = win.localStorage?.getItem(SFX_STORAGE_KEY);
    if (raw === null || raw === undefined) {
      return fallbackEnabled;
    }
    return raw !== "0" && raw !== "false";
  } catch {
    return fallbackEnabled;
  }
}

/**
 * Menyimpan preferensi efek suara ke localStorage dan memberi tahu komponen langganan.
 */
export function setSfxEnabled(enabled: boolean): void {
  fallbackEnabled = enabled;
  const win = getWindowSafe();
  if (!win) {
    return;
  }
  try {
    win.localStorage?.setItem(SFX_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Abaikan jika penyimpanan lokal dibatasi
  }
  try {
    if (typeof win.dispatchEvent === "function") {
      const event =
        typeof Event === "function"
          ? new Event(SFX_CHANGE_EVENT)
          : ({ type: SFX_CHANGE_EVENT } as Event);
      win.dispatchEvent(event);
    }
  } catch {
    // Abaikan kegagalan dispatch event di lingkungan non-DOM
  }
}

/**
 * Berlangganan perubahan status aktif/nonaktif SFX untuk sinkronisasi antar kontrol.
 */
export function subscribeSfxEnabled(
  onChange: (enabled: boolean) => void,
): () => void {
  const win = getWindowSafe();
  if (
    !win ||
    typeof win.addEventListener !== "function" ||
    typeof win.removeEventListener !== "function"
  ) {
    return () => {};
  }
  const handler = () => {
    onChange(getSfxEnabled());
  };
  win.addEventListener(SFX_CHANGE_EVENT, handler);
  return () => {
    win.removeEventListener?.(SFX_CHANGE_EVENT, handler);
  };
}

function getAudioContext(): AudioContext | null {
  const win = getWindowSafe();
  if (!win) {
    return null;
  }
  const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
  if (typeof AudioCtx !== "function") {
    return null;
  }
  try {
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    if (
      sharedAudioContext.state === "suspended" &&
      typeof sharedAudioContext.resume === "function"
    ) {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  options: {
    startOffset: number;
    duration: number;
    freqStart: number;
    freqEnd?: number;
    type?: OscillatorType;
    peakGain?: number;
  },
): void {
  const now = ctx.currentTime + options.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = options.type ?? "sine";
  osc.frequency.setValueAtTime(options.freqStart, now);
  if (options.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, options.freqEnd),
      now + options.duration,
    );
  }

  const peak = options.peakGain ?? 0.08;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + options.duration + 0.01);
}

/**
 * Memainkan efek suara mikro hasil sintesis Web Audio API tanpa berkas eksternal.
 * Selalu fail-safe bila audio tidak tersedia atau diblokir.
 */
export function playSfx(
  name: SfxName,
  options?: { force?: boolean },
): void {
  if (typeof window === "undefined") {
    return;
  }
  if (!options?.force && !getSfxEnabled()) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  try {
    switch (name) {
      case "tap":
        scheduleTone(ctx, {
          startOffset: 0,
          duration: 0.075,
          freqStart: 540,
          freqEnd: 420,
          type: "sine",
          peakGain: 0.055,
        });
        break;
      case "stamp":
        scheduleTone(ctx, {
          startOffset: 0,
          duration: 0.09,
          freqStart: 320,
          freqEnd: 640,
          type: "triangle",
          peakGain: 0.08,
        });
        scheduleTone(ctx, {
          startOffset: 0.06,
          duration: 0.12,
          freqStart: 660,
          freqEnd: 880,
          type: "sine",
          peakGain: 0.07,
        });
        break;
      case "error":
        scheduleTone(ctx, {
          startOffset: 0,
          duration: 0.12,
          freqStart: 240,
          freqEnd: 170,
          type: "triangle",
          peakGain: 0.07,
        });
        scheduleTone(ctx, {
          startOffset: 0.09,
          duration: 0.14,
          freqStart: 190,
          freqEnd: 145,
          type: "triangle",
          peakGain: 0.06,
        });
        break;
      case "envelopeOpen":
        scheduleTone(ctx, {
          startOffset: 0,
          duration: 0.16,
          freqStart: 523.25,
          freqEnd: 587.33,
          type: "sine",
          peakGain: 0.065,
        });
        scheduleTone(ctx, {
          startOffset: 0.08,
          duration: 0.22,
          freqStart: 659.25,
          freqEnd: 783.99,
          type: "sine",
          peakGain: 0.065,
        });
        break;
      case "celebrate": {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          scheduleTone(ctx, {
            startOffset: idx * 0.07,
            duration: 0.2,
            freqStart: freq,
            type: "sine",
            peakGain: 0.065,
          });
        });
        break;
      }
    }
  } catch {
    // Abaikan kegagalan sintesis Web Audio
  }
}

/**
 * Memicu getaran haptic ringan di perangkat pendukung secara fail-safe.
 */
export function triggerHaptic(pattern: number | number[] = 18): void {
  if (typeof navigator === "undefined") {
    return;
  }
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // Abaikan bila API vibrasi dibatasi
  }
}

/**
 * Khusus pengujian unit untuk mereset state internal modul SFX.
 */
export function __resetSfxForTest(): void {
  sharedAudioContext = null;
  fallbackEnabled = true;
}
