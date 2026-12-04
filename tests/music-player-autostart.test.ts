import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GIFT_MUSIC_START_EVENT,
  requestStartGiftMusic,
  triggerLibraryMusicAutoStart,
  type LibraryAutoStartState,
} from "@/components/gift/MusicPlayer";

function createInitialState(): LibraryAutoStartState {
  return {
    hasAutoStartAttempted: false,
    hasUserControlled: false,
    hasMediaError: false,
    isAutoStarting: false,
  };
}

describe("requestStartGiftMusic", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("men-dispatch GIFT_MUSIC_START_EVENT secara sinkron saat window tersedia", () => {
    const dispatched: string[] = [];
    const fakeWindow = {
      dispatchEvent: vi.fn((event: Event) => {
        dispatched.push(event.type);
        return true;
      }),
    };
    vi.stubGlobal("window", fakeWindow);

    requestStartGiftMusic();

    expect(dispatched).toEqual([GIFT_MUSIC_START_EVENT]);
    expect(fakeWindow.dispatchEvent).toHaveBeenCalledTimes(1);
  });

  it("aman menjadi no-op ketika window tidak tersedia (SSR)", () => {
    vi.stubGlobal("window", undefined);
    expect(() => requestStartGiftMusic()).not.toThrow();
  });
});

describe("triggerLibraryMusicAutoStart", () => {
  it("memanggil audio.play() secara sinkron pada percobaan pertama lalu memanggil onStarted", async () => {
    const state = createInitialState();
    let resolvePlay: (() => void) | undefined;
    const play = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePlay = resolve;
        }),
    );
    const onStarted = vi.fn();
    const onSilentFailure = vi.fn();

    const triggered = triggerLibraryMusicAutoStart(
      { paused: true, play },
      state,
      { onStarted, onSilentFailure },
    );

    expect(triggered).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(state.hasAutoStartAttempted).toBe(true);
    expect(state.isAutoStarting).toBe(true);

    resolvePlay?.();
    await Promise.resolve();

    expect(state.isAutoStarting).toBe(false);
    expect(onStarted).toHaveBeenCalledTimes(1);
    expect(onSilentFailure).not.toHaveBeenCalled();
  });

  it("hanya mencoba satu kali dan tidak menyalakan ulang setelah dijeda atau sukses", async () => {
    const state = createInitialState();
    const play = vi.fn(() => Promise.resolve());
    const onStarted = vi.fn();
    const onSilentFailure = vi.fn();

    expect(
      triggerLibraryMusicAutoStart({ paused: true, play }, state, {
        onStarted,
        onSilentFailure,
      }),
    ).toBe(true);
    await Promise.resolve();

    expect(
      triggerLibraryMusicAutoStart({ paused: true, play }, state, {
        onStarted,
        onSilentFailure,
      }),
    ).toBe(false);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("tidak memulai musik bila pengguna sudah mengontrol pemutar secara manual", () => {
    const state = createInitialState();
    state.hasUserControlled = true;
    const play = vi.fn(() => Promise.resolve());
    const onStarted = vi.fn();
    const onSilentFailure = vi.fn();

    const triggered = triggerLibraryMusicAutoStart(
      { paused: true, play },
      state,
      { onStarted, onSilentFailure },
    );

    expect(triggered).toBe(false);
    expect(play).not.toHaveBeenCalled();
    expect(onStarted).not.toHaveBeenCalled();
  });

  it("gagal dengan tenang (onSilentFailure) ketika browser menolak play()", async () => {
    const state = createInitialState();
    const play = vi.fn(() => Promise.reject(new Error("NotAllowedError")));
    const onStarted = vi.fn();
    const onSilentFailure = vi.fn();

    const triggered = triggerLibraryMusicAutoStart(
      { paused: true, play },
      state,
      { onStarted, onSilentFailure },
    );

    expect(triggered).toBe(true);
    await Promise.resolve();
    await Promise.resolve();

    expect(state.hasAutoStartAttempted).toBe(true);
    expect(state.isAutoStarting).toBe(false);
    expect(onStarted).not.toHaveBeenCalled();
    expect(onSilentFailure).toHaveBeenCalledTimes(1);
  });

  it("menangani error sinkron dari audio.play() tanpa melempar exception", () => {
    const state = createInitialState();
    const play = vi.fn(() => {
      throw new Error("Audio failure");
    });
    const onStarted = vi.fn();
    const onSilentFailure = vi.fn();

    const triggered = triggerLibraryMusicAutoStart(
      { paused: true, play },
      state,
      { onStarted, onSilentFailure },
    );

    expect(triggered).toBe(false);
    expect(state.hasAutoStartAttempted).toBe(true);
    expect(state.isAutoStarting).toBe(false);
    expect(onStarted).not.toHaveBeenCalled();
    expect(onSilentFailure).toHaveBeenCalledTimes(1);
  });
});
