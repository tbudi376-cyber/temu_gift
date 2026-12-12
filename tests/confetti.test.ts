import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockInstance, mockReset, mockCreate } = vi.hoisted(() => {
  const resetFn = vi.fn();
  const instanceFn = Object.assign(
    vi.fn(() => Promise.resolve(null)),
    { reset: resetFn },
  );
  const createFn = vi.fn(() => instanceFn);
  return {
    mockInstance: instanceFn,
    mockReset: resetFn,
    mockCreate: createFn,
  };
});

vi.mock("canvas-confetti", () => ({
  default: {
    create: mockCreate,
  },
}));

import {
  __resetConfettiCacheForTest,
  fireConfetti,
  resetConfetti,
} from "@/lib/confetti";

describe("confetti helper (tanpa blob Web Worker)", () => {
  beforeEach(() => {
    __resetConfettiCacheForTest();
    mockCreate.mockClear();
    mockInstance.mockClear();
    mockReset.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("menjadi no-op saat window tidak tersedia (SSR)", () => {
    vi.stubGlobal("window", undefined);

    expect(() => fireConfetti({ particleCount: 20 })).not.toThrow();
    expect(() => resetConfetti()).not.toThrow();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("membuat singleton confetti dengan useWorker: false dan resize: true", () => {
    vi.stubGlobal("window", {});

    fireConfetti({ particleCount: 40, spread: 60 });
    fireConfetti({ particleCount: 20 });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate).toHaveBeenCalledWith(undefined, {
      useWorker: false,
      resize: true,
    });
    expect(mockInstance).toHaveBeenCalledTimes(2);
    expect(mockInstance).toHaveBeenNthCalledWith(1, {
      particleCount: 40,
      spread: 60,
    });
  });

  it("memanggil reset() pada instance bersama dan menelan error canvas", () => {
    vi.stubGlobal("window", {});

    resetConfetti();
    expect(mockReset).not.toHaveBeenCalled();

    fireConfetti({ particleCount: 10 });
    resetConfetti();
    expect(mockReset).toHaveBeenCalledTimes(1);

    mockInstance.mockImplementationOnce(() => {
      throw new Error("Canvas unavailable");
    });
    expect(() => fireConfetti({ particleCount: 10 })).not.toThrow();

    mockReset.mockImplementationOnce(() => {
      throw new Error("Reset failed");
    });
    expect(() => resetConfetti()).not.toThrow();
  });
});
