export type CacheStore = {
  get(key: string): string | null;
  put(key: string, value: string, expirationInSeconds: number): void;
  withLock?: <T>(fn: () => T) => T;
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

export const ORDER_AUTH_FAIL_RATE_LIMIT = {
  limit: 15,
  windowSec: 15 * 60,
} as const;

export const ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT = {
  limit: 120,
  windowSec: 15 * 60,
} as const;

export const SAVE_ORDER_RATE_LIMIT = {
  limit: 90,
  windowSec: 10 * 60,
} as const;

export const VIEW_PER_GIFT_RATE_LIMIT = {
  limit: 120,
  windowSec: 10 * 60,
} as const;

export const VIEW_GLOBAL_RATE_LIMIT = {
  limit: 600,
  windowSec: 10 * 60,
} as const;

export const REPORT_GLOBAL_RATE_LIMIT = {
  limit: 20,
  windowSec: 60 * 60,
} as const;

export const REPORT_PER_GIFT_RATE_LIMIT = {
  limit: 5,
  windowSec: 60 * 60,
} as const;

export const VIEW_DEDUPE_WINDOW_SEC = 30 * 60;
export const PUBLIC_CONFIG_CACHE_TTL_SEC = 5 * 60;

const MAX_GAS_CACHE_TTL_SEC = 21_600;
const MAX_CACHE_SEGMENT_LEN = 64;

export type RateLimitRule = {
  key: string;
  limit: number;
  windowSec: number;
  atomic?: boolean;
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

export function sanitizeCacheSegment(raw: string): string {
  if (typeof raw !== "string") {
    return "";
  }
  return raw
    .trim()
    .replace(/[^A-Za-z0-9._:-]/g, "")
    .slice(0, MAX_CACHE_SEGMENT_LEN);
}

type EvaluatedRateLimitState =
  | { kind: "fresh" }
  | {
      kind: "active";
      count: number;
      windowStartMs: number;
      remainingWindowMs: number;
    };

function evaluateRateLimitState(
  store: CacheStore,
  rule: RateLimitRule,
  nowMs: number,
): EvaluatedRateLimitState {
  const windowMs = Math.max(0, rule.windowSec) * 1000;
  const existing = parseRateLimitRecord(store.get(rule.key));
  const isActiveWindow =
    existing !== null &&
    nowMs >= existing.windowStartMs &&
    nowMs - existing.windowStartMs < windowMs;

  if (!isActiveWindow) {
    return { kind: "fresh" };
  }

  return {
    kind: "active",
    count: existing.count,
    windowStartMs: existing.windowStartMs,
    remainingWindowMs: existing.windowStartMs + windowMs - nowMs,
  };
}

/**
 * Memeriksa status rate limit secara read-only tanpa menambah penghitung di cache.
 */
export function isRateLimited(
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

  const state = evaluateRateLimitState(store, rule, nowMs);
  if (state.kind === "fresh") {
    return {
      allowed: true,
      remaining: rule.limit,
      count: 0,
      retryAfterSec: 0,
    };
  }

  if (state.count >= rule.limit) {
    return {
      allowed: false,
      remaining: 0,
      count: state.count,
      retryAfterSec: Math.max(1, Math.ceil(state.remainingWindowMs / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, rule.limit - state.count),
    count: state.count,
    retryAfterSec: 0,
  };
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

  const consume = (): RateLimitResult => {
    const state = evaluateRateLimitState(store, rule, nowMs);
    if (state.kind === "fresh") {
      const fresh: RateLimitRecord = { count: 1, windowStartMs: nowMs };
      store.put(rule.key, JSON.stringify(fresh), clampCacheTtlSec(rule.windowSec));
      return {
        allowed: true,
        remaining: Math.max(0, rule.limit - 1),
        count: 1,
        retryAfterSec: 0,
      };
    }

    if (state.count >= rule.limit) {
      return {
        allowed: false,
        remaining: 0,
        count: state.count,
        retryAfterSec: Math.max(1, Math.ceil(state.remainingWindowMs / 1000)),
      };
    }

    const nextCount = state.count + 1;
    const updated: RateLimitRecord = {
      count: nextCount,
      windowStartMs: state.windowStartMs,
    };
    store.put(
      rule.key,
      JSON.stringify(updated),
      clampCacheTtlSec(state.remainingWindowMs / 1000),
    );

    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - nextCount),
      count: nextCount,
      retryAfterSec: 0,
    };
  };

  if (rule.atomic && typeof store.withLock === "function") {
    return store.withLock(consume);
  }
  return consume();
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
