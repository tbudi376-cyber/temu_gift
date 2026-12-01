import { describe, expect, it, vi } from "vitest";
import {
  type CacheStore,
  CHECK_SLUG_RATE_LIMIT,
  checkAndConsumeRateLimit,
  checkAndMarkViewDedupe,
  CREATE_ORDER_RATE_LIMIT,
  isRateLimited,
  ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT,
  ORDER_AUTH_FAIL_RATE_LIMIT,
  PUBLIC_CONFIG_CACHE_TTL_SEC,
  REPORT_GLOBAL_RATE_LIMIT,
  REPORT_PER_GIFT_RATE_LIMIT,
  SAVE_ORDER_RATE_LIMIT,
  TRACK_GLOBAL_RATE_LIMIT,
  TRACK_PER_CODE_RATE_LIMIT,
  UNLOCK_RATE_LIMIT,
  UPLOAD_PAYMENT_PROOF_RATE_LIMIT,
  UPLOAD_PHOTO_RATE_LIMIT,
  VIEW_DEDUPE_WINDOW_SEC,
  VIEW_GLOBAL_RATE_LIMIT,
  VIEW_PER_GIFT_RATE_LIMIT,
} from "../src/core/ratelimit";

type PutCall = { key: string; value: string; expirationInSeconds: number };

function createMemoryCacheStore(getNowMs: () => number) {
  const entries = new Map<string, { value: string; expiresAtMs: number }>();
  const putCalls: PutCall[] = [];

  const store: CacheStore = {
    get(key: string): string | null {
      const hit = entries.get(key);
      if (!hit) return null;
      if (getNowMs() >= hit.expiresAtMs) {
        entries.delete(key);
        return null;
      }
      return hit.value;
    },
    put(key: string, value: string, expirationInSeconds: number): void {
      putCalls.push({ key, value, expirationInSeconds });
      entries.set(key, {
        value,
        expiresAtMs: getNowMs() + expirationInSeconds * 1000,
      });
    },
  };

  return { store, putCalls, entries };
}

describe("konstanta rate limit & cache TTL", () => {
  it("mendefinisikan konstanta jendela dan TTL sesuai spesifikasi Fase 1", () => {
    expect(UNLOCK_RATE_LIMIT).toEqual({ limit: 5, windowSec: 15 * 60 });
    expect(VIEW_DEDUPE_WINDOW_SEC).toBe(30 * 60);
    expect(PUBLIC_CONFIG_CACHE_TTL_SEC).toBe(5 * 60);
  });

  it("mendefinisikan konstanta rate limit Fase 2 sesuai ARCHITECTURE.md §6", () => {
    expect(CREATE_ORDER_RATE_LIMIT).toEqual({ limit: 20, windowSec: 60 * 60 });
    expect(UPLOAD_PHOTO_RATE_LIMIT).toEqual({ limit: 40, windowSec: 60 * 60 });
    expect(UPLOAD_PAYMENT_PROOF_RATE_LIMIT).toEqual({
      limit: 10,
      windowSec: 60 * 60,
    });
    expect(TRACK_PER_CODE_RATE_LIMIT).toEqual({ limit: 10, windowSec: 10 * 60 });
    expect(TRACK_GLOBAL_RATE_LIMIT).toEqual({ limit: 60, windowSec: 10 * 60 });
    expect(CHECK_SLUG_RATE_LIMIT).toEqual({ limit: 60, windowSec: 10 * 60 });
    expect(ORDER_AUTH_FAIL_RATE_LIMIT).toEqual({ limit: 15, windowSec: 15 * 60 });
    expect(ORDER_AUTH_FAIL_GLOBAL_RATE_LIMIT).toEqual({
      limit: 120,
      windowSec: 15 * 60,
    });
    expect(SAVE_ORDER_RATE_LIMIT).toEqual({ limit: 90, windowSec: 10 * 60 });
    expect(VIEW_PER_GIFT_RATE_LIMIT).toEqual({ limit: 120, windowSec: 10 * 60 });
    expect(VIEW_GLOBAL_RATE_LIMIT).toEqual({ limit: 600, windowSec: 10 * 60 });
    expect(REPORT_GLOBAL_RATE_LIMIT).toEqual({ limit: 20, windowSec: 60 * 60 });
    expect(REPORT_PER_GIFT_RATE_LIMIT).toEqual({ limit: 5, windowSec: 60 * 60 });
  });
});

describe("checkAndConsumeRateLimit", () => {
  it("mengizinkan 5 panggilan pertama pada jendela 15 menit (remaining 4..0) lalu menolak panggilan ke-6", () => {
    let nowMs = 1_700_000_000_000;
    const { store, putCalls } = createMemoryCacheStore(() => nowMs);
    const rule = { key: "unlock:pub-gift-1", ...UNLOCK_RATE_LIMIT };

    for (let i = 1; i <= 5; i++) {
      const res = checkAndConsumeRateLimit(store, rule, nowMs);
      expect(res).toEqual({
        allowed: true,
        remaining: 5 - i,
        count: i,
        retryAfterSec: 0,
      });
      nowMs += 10_000; // maju 10 detik per percobaan
    }

    // TTL panggilan pertama 900s, panggilan ke-5 (+40s) sisa 860s
    expect(putCalls[0].expirationInSeconds).toBe(900);
    expect(putCalls[4].expirationInSeconds).toBe(860);

    // Panggilan ke-6 pada t = +50s → sisa jendela 850s
    const sixth = checkAndConsumeRateLimit(store, rule, nowMs);
    expect(sixth).toEqual({
      allowed: false,
      remaining: 0,
      count: 5,
      retryAfterSec: 850,
    });
    expect(sixth.retryAfterSec).toBeGreaterThan(0);
    expect(putCalls).toHaveLength(5);
  });

  it("memisahkan kuota antar objek berbeda (gift A vs gift B)", () => {
    const nowMs = 1_700_000_000_000;
    const { store } = createMemoryCacheStore(() => nowMs);

    for (let i = 0; i < 5; i++) {
      expect(
        checkAndConsumeRateLimit(
          store,
          { key: "unlock:gift-A", ...UNLOCK_RATE_LIMIT },
          nowMs,
        ).allowed,
      ).toBe(true);
    }

    expect(
      checkAndConsumeRateLimit(
        store,
        { key: "unlock:gift-A", ...UNLOCK_RATE_LIMIT },
        nowMs,
      ).allowed,
    ).toBe(false);

    expect(
      checkAndConsumeRateLimit(
        store,
        { key: "unlock:gift-B", ...UNLOCK_RATE_LIMIT },
        nowMs,
      ),
    ).toEqual({
      allowed: true,
      remaining: 4,
      count: 1,
      retryAfterSec: 0,
    });
  });

  it("mereset kuota kembali ke allowed: true setelah melewati windowSec", () => {
    let nowMs = 1_700_000_000_000;
    const { store } = createMemoryCacheStore(() => nowMs);
    const rule = { key: "unlock:gift-reset", ...UNLOCK_RATE_LIMIT };

    for (let i = 0; i < 5; i++) {
      checkAndConsumeRateLimit(store, rule, nowMs);
    }
    expect(checkAndConsumeRateLimit(store, rule, nowMs).allowed).toBe(false);

    // Lompat tepat ke akhir jendela (15 menit)
    nowMs += UNLOCK_RATE_LIMIT.windowSec * 1000;
    const afterReset = checkAndConsumeRateLimit(store, rule, nowMs);
    expect(afterReset).toEqual({
      allowed: true,
      remaining: 4,
      count: 1,
      retryAfterSec: 0,
    });
  });

  it("menjaga batas TTL CacheService (>= 1 detik dan <= 21600 detik) dan tahan payload cache rusak", () => {
    let nowMs = 1_700_000_000_000;
    const { store, putCalls } = createMemoryCacheStore(() => nowMs);

    checkAndConsumeRateLimit(
      store,
      { key: "long-ttl", limit: 3, windowSec: 86_400 },
      nowMs,
    );
    expect(putCalls[0].expirationInSeconds).toBe(21_600);

    // Sisa jendela 200ms → TTL minimal 1 detik
    checkAndConsumeRateLimit(
      store,
      { key: "short-ttl", limit: 3, windowSec: 1 },
      nowMs,
    );
    nowMs += 800;
    checkAndConsumeRateLimit(
      store,
      { key: "short-ttl", limit: 3, windowSec: 1 },
      nowMs,
    );
    expect(putCalls[2].expirationInSeconds).toBe(1);

    // Payload cache rusak tidak melempar error
    store.put("corrupt-key", "{bukan-json", 60);
    const recovered = checkAndConsumeRateLimit(
      store,
      { key: "corrupt-key", limit: 2, windowSec: 60 },
      nowMs,
    );
    expect(recovered).toEqual({
      allowed: true,
      remaining: 1,
      count: 1,
      retryAfterSec: 0,
    });
  });
});

describe("checkAndMarkViewDedupe", () => {
  it("mengembalikan shouldCount: true pada kunjungan pertama dengan TTL 1800 detik, lalu false dalam jendela", () => {
    let nowMs = 1_700_000_000_000;
    const { store, putCalls } = createMemoryCacheStore(() => nowMs);

    const first = checkAndMarkViewDedupe(store, "pub-123", "viewer-abc");
    expect(first).toEqual({ shouldCount: true });
    expect(putCalls).toEqual([
      {
        key: "view:pub-123:viewer-abc",
        value: "1",
        expirationInSeconds: 1800,
      },
    ]);

    nowMs += 60_000; // 1 menit kemudian
    const second = checkAndMarkViewDedupe(store, "pub-123", "viewer-abc");
    expect(second).toEqual({ shouldCount: false });
    expect(putCalls).toHaveLength(1);

    // Setelah 30 menit berlalu, boleh dihitung lagi
    nowMs += VIEW_DEDUPE_WINDOW_SEC * 1000;
    const afterWindow = checkAndMarkViewDedupe(store, "pub-123", "viewer-abc");
    expect(afterWindow).toEqual({ shouldCount: true });
  });

  it("menghitung viewerKey berbeda dan pid berbeda secara terpisah", () => {
    const nowMs = 1_700_000_000_000;
    const { store } = createMemoryCacheStore(() => nowMs);

    expect(checkAndMarkViewDedupe(store, "pub-1", "viewer-A")).toEqual({
      shouldCount: true,
    });
    expect(checkAndMarkViewDedupe(store, "pub-1", "viewer-B")).toEqual({
      shouldCount: true,
    });
    expect(checkAndMarkViewDedupe(store, "pub-2", "viewer-A")).toEqual({
      shouldCount: true,
    });
    expect(checkAndMarkViewDedupe(store, "pub-1", "viewer-A")).toEqual({
      shouldCount: false,
    });
  });

  it("aman menolak viewerKey atau pid kosong / hanya karakter tak valid tanpa menulis cache", () => {
    const nowMs = 1_700_000_000_000;
    const { store, putCalls } = createMemoryCacheStore(() => nowMs);

    expect(checkAndMarkViewDedupe(store, "pub-1", "")).toEqual({
      shouldCount: false,
    });
    expect(checkAndMarkViewDedupe(store, "pub-1", "   ")).toEqual({
      shouldCount: false,
    });
    expect(checkAndMarkViewDedupe(store, "pub-1", "!@#$%^&*()")).toEqual({
      shouldCount: false,
    });
    expect(checkAndMarkViewDedupe(store, "", "viewer-1")).toEqual({
      shouldCount: false,
    });
    expect(checkAndMarkViewDedupe(store, "///", "viewer-1")).toEqual({
      shouldCount: false,
    });
    expect(putCalls).toHaveLength(0);
  });

  it("menormalisasi karakter tak aman pada viewerKey dan membatasi panjang kunci cache", () => {
    const nowMs = 1_700_000_000_000;
    const { store, putCalls } = createMemoryCacheStore(() => nowMs);

    const longUnsafeKey = `  vk_${"a".repeat(200)}/<script>  `;
    expect(checkAndMarkViewDedupe(store, "pub-1", longUnsafeKey)).toEqual({
      shouldCount: true,
    });
    expect(checkAndMarkViewDedupe(store, "pub-1", longUnsafeKey)).toEqual({
      shouldCount: false,
    });

    expect(putCalls).toHaveLength(1);
    expect(putCalls[0].key).toMatch(/^view:[A-Za-z0-9._:-]+:[A-Za-z0-9._:-]+$/);
    expect(putCalls[0].key.length).toBeLessThanOrEqual(200);
  });
});

describe("atomic rate limit & isRateLimited", () => {
  it("memanggil store.withLock tepat 1 kali saat atomic: true dan tidak memanggilnya tanpa atomic", () => {
    const nowMs = 1_700_000_000_000;
    const { store } = createMemoryCacheStore(() => nowMs);
    const withLockSpy = vi.fn((fn: () => unknown) => fn());
    const lockedStore: CacheStore = {
      ...store,
      withLock: <T>(fn: () => T): T => withLockSpy(fn) as T,
    };

    const nonAtomic = checkAndConsumeRateLimit(
      lockedStore,
      { key: "rl:plain", limit: 5, windowSec: 60 },
      nowMs,
    );
    expect(nonAtomic.allowed).toBe(true);
    expect(withLockSpy).not.toHaveBeenCalled();

    const atomicRes = checkAndConsumeRateLimit(
      lockedStore,
      { key: "rl:atomic", limit: 5, windowSec: 60, atomic: true },
      nowMs,
    );
    expect(atomicRes.allowed).toBe(true);
    expect(withLockSpy).toHaveBeenCalledTimes(1);
  });

  it("isRateLimited hanya membaca cache (tanpa put), mengembalikan allowed: true saat belum penuh, dan allowed: false + retryAfterSec >= 1 saat count >= limit", () => {
    let nowMs = 1_700_000_000_000;
    const { store, putCalls } = createMemoryCacheStore(() => nowMs);
    const rule = { key: "auth_fail:TW-ABCD2345", limit: 3, windowSec: 900 };

    // Belum ada entri
    const emptyPeek = isRateLimited(store, rule, nowMs);
    expect(emptyPeek).toEqual({
      allowed: true,
      remaining: 3,
      count: 0,
      retryAfterSec: 0,
    });
    expect(putCalls).toHaveLength(0);

    // Konsumsi 2 kali -> masih di bawah limit 3
    checkAndConsumeRateLimit(store, rule, nowMs);
    nowMs += 10_000;
    checkAndConsumeRateLimit(store, rule, nowMs);
    expect(putCalls).toHaveLength(2);

    const partialPeek = isRateLimited(store, rule, nowMs);
    expect(partialPeek).toEqual({
      allowed: true,
      remaining: 1,
      count: 2,
      retryAfterSec: 0,
    });
    expect(putCalls).toHaveLength(2);

    // Konsumsi ke-3 -> mencapai limit
    nowMs += 5_000;
    checkAndConsumeRateLimit(store, rule, nowMs);
    expect(putCalls).toHaveLength(3);

    const blockedPeek = isRateLimited(store, rule, nowMs);
    expect(blockedPeek.allowed).toBe(false);
    expect(blockedPeek.remaining).toBe(0);
    expect(blockedPeek.count).toBe(3);
    expect(blockedPeek.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(blockedPeek.retryAfterSec).toBe(885);
    expect(putCalls).toHaveLength(3);

    // Setelah jendela berakhir -> kembali allowed: true tanpa mutasi cache
    nowMs += 900 * 1000;
    const expiredPeek = isRateLimited(store, rule, nowMs);
    expect(expiredPeek).toEqual({
      allowed: true,
      remaining: 3,
      count: 0,
      retryAfterSec: 0,
    });
    expect(putCalls).toHaveLength(3);
  });
});
