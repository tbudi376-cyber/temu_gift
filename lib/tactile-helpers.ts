export interface TimelineStampProgress {
  visitedCount: number;
  total: number;
  percent: number;
  allVisited: boolean;
}

/**
 * Menghitung rasio piksel yang sudah tergosok (alpha < 128) dari buffer RGBA canvas.
 */
export function calculateScratchedRatio(
  rgbaData: Uint8ClampedArray,
  sampleStride = 4,
): number {
  const totalPixels = Math.floor(rgbaData.length / 4);
  if (totalPixels <= 0) {
    return 0;
  }
  const stride = Math.max(1, Math.floor(sampleStride));
  let sampled = 0;
  let cleared = 0;

  for (let pixel = 0; pixel < totalPixels; pixel += stride) {
    const alpha = rgbaData[pixel * 4 + 3];
    sampled += 1;
    if (alpha < 128) {
      cleared += 1;
    }
  }

  return sampled > 0 ? cleared / sampled : 0;
}

/**
 * Menentukan apakah goresan pada polaroid sudah melewati ambang buka otomatis.
 */
export function shouldAutoRevealScratch(
  ratio: number,
  threshold = 0.42,
): boolean {
  return ratio >= threshold;
}

/**
 * Menghitung progres stempel pos timeline secara aman dengan deduplikasi indeks.
 */
export function computeTimelineStampProgress(
  visitedIndices: Iterable<number>,
  totalItems: number,
): TimelineStampProgress {
  const total = Math.max(0, Math.floor(totalItems));
  if (total === 0) {
    return {
      visitedCount: 0,
      total: 0,
      percent: 100,
      allVisited: true,
    };
  }

  const uniqueValid = new Set<number>();
  for (const idx of visitedIndices) {
    if (Number.isInteger(idx) && idx >= 0 && idx < total) {
      uniqueValid.add(idx);
    }
  }

  const visitedCount = uniqueValid.size;
  return {
    visitedCount,
    total,
    percent: Math.round((visitedCount / total) * 100),
    allVisited: visitedCount >= total,
  };
}
