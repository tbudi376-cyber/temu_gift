import { describe, expect, it } from "vitest";
import {
  calculateScratchedRatio,
  computeTimelineStampProgress,
  shouldAutoRevealScratch,
} from "@/lib/tactile-helpers";

describe("lib/tactile-helpers", () => {
  it("menghitung rasio piksel terhapus dari RGBA buffer dengan akurat", () => {
    expect(calculateScratchedRatio(new Uint8ClampedArray(0))).toBe(0);

    // 4 piksel: 2 transparan (alpha=0), 2 solid (alpha=255)
    const buffer = new Uint8ClampedArray([
      0, 0, 0, 0,
      0, 0, 0, 255,
      0, 0, 0, 10,
      0, 0, 0, 255,
    ]);
    expect(calculateScratchedRatio(buffer, 1)).toBeCloseTo(0.5, 4);

    // Dengan stride 2 -> memeriksa piksel ke-0 (alpha=0) dan ke-2 (alpha=10) -> 1.0
    expect(calculateScratchedRatio(buffer, 2)).toBeCloseTo(1, 4);
  });

  it("menentukan ambang batas buka otomatis scratch polaroid secara deterministik", () => {
    expect(shouldAutoRevealScratch(0.41)).toBe(false);
    expect(shouldAutoRevealScratch(0.42)).toBe(true);
    expect(shouldAutoRevealScratch(0.85)).toBe(true);
    expect(shouldAutoRevealScratch(0.55, 0.6)).toBe(false);
  });

  it("menghitung progres stempel pos timeline dengan deduplikasi dan batas aman", () => {
    expect(computeTimelineStampProgress([], 0)).toEqual({
      visitedCount: 0,
      total: 0,
      percent: 100,
      allVisited: true,
    });

    expect(computeTimelineStampProgress([0, 0, 2, -1, 99], 4)).toEqual({
      visitedCount: 2,
      total: 4,
      percent: 50,
      allVisited: false,
    });

    expect(computeTimelineStampProgress([0, 1, 2, 3], 4)).toEqual({
      visitedCount: 4,
      total: 4,
      percent: 100,
      allVisited: true,
    });
  });
});
