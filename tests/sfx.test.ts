import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetSfxForTest,
  getSfxEnabled,
  playSfx,
  setSfxEnabled,
  SFX_CHANGE_EVENT,
  SFX_STORAGE_KEY,
  subscribeSfxEnabled,
  triggerHaptic,
} from "@/lib/sfx";

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("lib/sfx", () => {
  beforeEach(() => {
    __resetSfxForTest();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("memakai kunci penyimpanan temu_gift_sfx_v1 dan default aktif pada SSR/browser baru", () => {
    expect(SFX_STORAGE_KEY).toBe("temu_gift_sfx_v1");

    vi.stubGlobal("window", undefined);
    expect(getSfxEnabled()).toBe(true);

    const storage = createMemoryStorage();
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent: vi.fn(),
    });
    expect(getSfxEnabled()).toBe(true);
  });

  it("membaca dan menulis preferensi mute secara aman meski storage melempar error", () => {
    const storage = createMemoryStorage({ [SFX_STORAGE_KEY]: "0" });
    const events: Event[] = [];
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent: vi.fn((event: Event) => {
        events.push(event);
        return true;
      }),
    });

    expect(getSfxEnabled()).toBe(false);
    setSfxEnabled(true);
    expect(storage.getItem(SFX_STORAGE_KEY)).toBe("1");
    expect(getSfxEnabled()).toBe(true);
    expect(events.some((e) => e.type === SFX_CHANGE_EVENT)).toBe(true);

    setSfxEnabled(false);
    expect(storage.getItem(SFX_STORAGE_KEY)).toBe("0");
    expect(getSfxEnabled()).toBe(false);
  });

  it("tetap aman dan memakai fallback memori saat localStorage melempar SecurityError", () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new Error("SecurityError");
      },
      dispatchEvent: vi.fn(),
    });
    expect(() => getSfxEnabled()).not.toThrow();
    expect(getSfxEnabled()).toBe(true);
    expect(() => setSfxEnabled(false)).not.toThrow();
    expect(getSfxEnabled()).toBe(false);
  });

  it("subscribeSfxEnabled memanggil callback saat event perubahan dipancarkan", () => {
    const listeners = new Map<string, Set<() => void>>();
    const storage = createMemoryStorage();
    vi.stubGlobal("window", {
      localStorage: storage,
      addEventListener: vi.fn((type: string, cb: () => void) => {
        if (!listeners.has(type)) {
          listeners.set(type, new Set());
        }
        listeners.get(type)?.add(cb);
      }),
      removeEventListener: vi.fn((type: string, cb: () => void) => {
        listeners.get(type)?.delete(cb);
      }),
      dispatchEvent: vi.fn((event: Event) => {
        listeners.get(event.type)?.forEach((cb) => cb());
        return true;
      }),
    });

    const states: boolean[] = [];
    const unsubscribe = subscribeSfxEnabled((enabled) => {
      states.push(enabled);
    });

    setSfxEnabled(false);
    setSfxEnabled(true);
    unsubscribe();
    setSfxEnabled(false);

    expect(states).toEqual([false, true]);
  });

  it("playSfx tidak melempar error di SSR atau saat AudioContext tidak tersedia", () => {
    vi.stubGlobal("window", undefined);
    expect(() => playSfx("tap")).not.toThrow();

    vi.stubGlobal("window", {
      localStorage: createMemoryStorage(),
    });
    expect(() => playSfx("celebrate")).not.toThrow();
  });

  it("playSfx mensintesis nada via AudioContext saat aktif dan menghormati mute kecuali force", () => {
    const oscStarts = vi.fn();
    const oscStops = vi.fn();
    const resume = vi.fn(() => Promise.resolve());
    const storage = createMemoryStorage();

    class FakeAudioContext {
      state: AudioContextState = "suspended";
      currentTime = 1.0;
      destination = {} as AudioDestinationNode;
      resume = resume;
      createOscillator() {
        return {
          type: "sine" as OscillatorType,
          frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: oscStarts,
          stop: oscStops,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        };
      }
    }

    vi.stubGlobal("window", {
      localStorage: storage,
      AudioContext: FakeAudioContext,
    });

    playSfx("tap");
    expect(resume).toHaveBeenCalledTimes(1);
    expect(oscStarts).toHaveBeenCalledTimes(1);

    setSfxEnabled(false);
    oscStarts.mockClear();
    playSfx("stamp");
    expect(oscStarts).not.toHaveBeenCalled();

    playSfx("celebrate", { force: true });
    expect(oscStarts.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("triggerHaptic bersifat fail-safe saat navigator.vibrate tidak tersedia atau melempar error", () => {
    vi.stubGlobal("navigator", {});
    expect(() => triggerHaptic(20)).not.toThrow();

    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    triggerHaptic([15, 25]);
    expect(vibrate).toHaveBeenCalledWith([15, 25]);

    vi.stubGlobal("navigator", {
      vibrate: () => {
        throw new Error("Blocked");
      },
    });
    expect(() => triggerHaptic(15)).not.toThrow();
  });
});
