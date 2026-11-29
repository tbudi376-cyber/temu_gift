export type CacheStore = {
  get(key: string): string | null;
  put(key: string, value: string, expirationInSeconds: number): void;
};

export const UNLOCK_RATE_LIMIT = {
  limit: 5,
  windowSec: 15 * 60,
} as const;

export const CREATE_ORDER_RATE_LIMIT = {
  limit: 20,
  windowSec: 60 * 60,
} as const;

export const UPLOAD_PHOTO_RATE_LIMIT = {
  limit: 40,
  windowSec: 60 * 60,
} as const;

export const UPLOAD_PAYMENT_PROOF_RATE_LIMIT = {
  limit: 10,
  windowSec: 60 * 60,
} as const;

export const TRACK_PER_CODE_RATE_LIMIT = {
  limit: 10,
  windowSec: 10 * 60,
} as const;

export const TRACK_GLOBAL_RATE_LIMIT = {
  limit: 60,
  windowSec: 10 * 60,
} as const;

export const CHECK_SLUG_RATE_LIMIT = {
  limit: 60,
  windowSec: 10 * 60,
} as const;

export const VIEW_DEDUPE_WINDOW_SEC = 30 * 60;
export const PUBLIC_CONFIG_CACHE_TTL_SEC = 5 * 60;

const MAX_GAS_CACHE_TTL_SEC = 21_600;
const MAX_CACHE_SEGMENT_LEN = 64;

export type RateLimitRule = {
  key: string;
  limit: number;
  windowSec: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  count: number;
  retryAfterSec: number;
};

type RateLimitRecord = {
  count: number;
  windowStartMs: number;
};

function clampCacheTtlSec(sec: number): number {
  if (!Number.isFinite(sec)) {
    return 1;
  }
  const rounded = Math.ceil(sec);
  if (rounded < 1) {
    return 1;
  }
  if (rounded > MAX_GAS_CACHE_TTL_SEC) {
    return MAX_GAS_CACHE_TTL_SEC;
  }
  return rounded;
}

function parseRateLimitRecord(raw: string | null): RateLimitRecord | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.count !== "number" ||
      !Number.isFinite(record.count) ||
      record.count < 0 ||
      typeof record.windowStartMs !== "number" ||
      !Number.isFinite(record.windowStartMs)
    ) {
      return null;
    }
    return {
      count: Math.floor(record.count),
      windowStartMs: record.windowStartMs,
    };
  } catch {
    return null;
  }
}

function sanitizeCacheSegment(raw: string): string {
  if (typeof raw !== "string") {
    return "";
  }
  return raw
    .trim()
    .replace(/[^A-Za-z0-9._:-]/g, "")
    .slice(0, MAX_CACHE_SEGMENT_LEN);
}

export function checkAndConsumeRateLimit(
  store: CacheStore,
  rule: RateLimitRule,
  nowMs = Date.now(),
): RateLimitResult {
  if (rule.limit <= 0) {
    return {
      allowed: false,
      remaining: 0,
      count: 0,
      retryAfterSec: clampCacheTtlSec(rule.windowSec),
    };
  }

  const windowMs = Math.max(0, rule.windowSec) * 1000;
  const existing = parseRateLimitRecord(store.get(rule.key));
  const isActiveWindow =
    existing !== null &&
    nowMs >= existing.windowStartMs &&
    nowMs - existing.windowStartMs < windowMs;

  if (!isActiveWindow) {
    const fresh: RateLimitRecord = { count: 1, windowStartMs: nowMs };
    store.put(rule.key, JSON.stringify(fresh), clampCacheTtlSec(rule.windowSec));
    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - 1),
      count: 1,
      retryAfterSec: 0,
    };
  }

  const remainingWindowMs = existing.windowStartMs + windowMs - nowMs;

  if (existing.count >= rule.limit) {
    return {
      allowed: false,
      remaining: 0,
      count: existing.count,
      retryAfterSec: Math.max(1, Math.ceil(remainingWindowMs / 1000)),
    };
  }

  const nextCount = existing.count + 1;
  const updated: RateLimitRecord = {
    count: nextCount,
    windowStartMs: existing.windowStartMs,
  };
  store.put(
    rule.key,
    JSON.stringify(updated),
    clampCacheTtlSec(remainingWindowMs / 1000),
  );

  return {
    allowed: true,
    remaining: Math.max(0, rule.limit - nextCount),
    count: nextCount,
    retryAfterSec: 0,
  };
}

export function checkAndMarkViewDedupe(
  store: CacheStore,
  pid: string,
  viewerKey: string,
): { shouldCount: boolean } {
  const cleanPid = sanitizeCacheSegment(pid);
  const cleanViewerKey = sanitizeCacheSegment(viewerKey);
  if (!cleanPid || !cleanViewerKey) {
    return { shouldCount: false };
  }

  const cacheKey = `view:${cleanPid}:${cleanViewerKey}`;
  if (store.get(cacheKey) !== null) {
    return { shouldCount: false };
  }

  store.put(cacheKey, "1", VIEW_DEDUPE_WINDOW_SEC);
  return { shouldCount: true };
}
