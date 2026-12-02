import { describe, expect, it, vi } from "vitest";
import type {
  GiftRecord,
  OrderRecord,
  ReportRecord,
} from "../src/core/handlers";
import type { TurnstileVerifier } from "../src/core/order-handlers";
import type { CacheStore } from "../src/core/ratelimit";
import {
  handleReport,
  MAX_REPORT_NOTE_LENGTH,
  REPORT_REASONS,
  type ReportHandlerDeps,
  type ReportRepository,
} from "../src/core/report-handler";

const BASE_NOW_MS = 1_795_000_000_000;

class MemoryCacheStore implements CacheStore {
  private map = new Map<string, { value: string; expiresAtMs: number }>();
  public withLockSpy = vi.fn((fn: () => unknown) => fn());

  constructor(private readonly getNowMs: () => number) {}

  get(key: string): string | null {
    const entry = this.map.get(key);
    if (!entry) {
      return null;
    }
    if (this.getNowMs() >= entry.expiresAtMs) {
      this.map.delete(key);
      return null;
    }
    return entry.value;
  }

  put(key: string, value: string, expirationInSeconds: number): void {
    this.map.set(key, {
      value,
      expiresAtMs: this.getNowMs() + expirationInSeconds * 1000,
    });
  }

  withLock<T>(fn: () => T): T {
    return this.withLockSpy(fn) as T;
  }
}

function makeDeterministicRandomBytes(seed = 1): (length: number) => Uint8Array {
  let state = seed;
  return (length: number) => {
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) {
      state = (state * 37 + 17) % 240;
      out[i] = state;
    }
    return out;
  };
}

function makeGift(overrides?: Partial<GiftRecord>): GiftRecord {
  return {
    publicId: "pubgift00001",
    orderCode: "TW-RPT00001",
    customSlug: "demo-kado-sari",
    contentJson: "{}",
    themeJson: "{}",
    passwordHash: "",
    passwordSalt: "",
    passwordHint: "",
    activatedAt: new Date(BASE_NOW_MS - 86_400_000).toISOString(),
    expiresAt: new Date(BASE_NOW_MS + 30 * 86_400_000).toISOString(),
    isSuspended: false,
    viewCount: 0,
    firstViewedAt: "",
    lastViewedAt: "",
    ...overrides,
  };
}

function makeOrder(overrides?: Partial<OrderRecord>): OrderRecord {
  return {
    orderCode: "TW-RPT00001",
    templateId: "birthday-story",
    status: "active",
    publicId: "pubgift00001",
    ...overrides,
  };
}

function makeFixture(opts?: {
  gifts?: GiftRecord[];
  orders?: OrderRecord[];
  turnstile?: TurnstileVerifier;
  initialNowMs?: number;
}) {
  let nowMs = opts?.initialNowMs ?? BASE_NOW_MS;
  const cache = new MemoryCacheStore(() => nowMs);
  const gifts = opts?.gifts ?? [makeGift()];
  const orders = opts?.orders ?? [makeOrder()];
  const savedReports: ReportRecord[] = [];
  const callOrder: string[] = [];

  const origWithLock = cache.withLock.bind(cache);
  cache.withLock = <T>(fn: () => T): T => {
    callOrder.push("cache:withLock:enter");
    try {
      return origWithLock(fn);
    } finally {
      callOrder.push("cache:withLock:exit");
    }
  };

  const repo: ReportRepository = {
    findGiftBySlugOrPublicId: vi.fn(
      (slugOrPid: string) =>
        gifts.find(
          (g) => g.customSlug === slugOrPid || g.publicId === slugOrPid,
        ) ?? null,
    ),
    findOrderByCode: vi.fn(
      (orderCode: string) =>
        orders.find((o) => o.orderCode === orderCode) ?? null,
    ),
    addReportRecord: vi.fn((report: ReportRecord) => {
      callOrder.push("repo:addReportRecord");
      savedReports.push(report);
    }),
  };

  const deps: ReportHandlerDeps = {
    repo,
    cache,
    randomBytes: makeDeterministicRandomBytes(),
    turnstile: opts?.turnstile,
    nowMs: () => nowMs,
  };

  return {
    deps,
    repo,
    cache,
    savedReports,
    callOrder,
    advanceMs: (delta: number) => {
      nowMs += delta;
    },
  };
}

describe("handleReport", () => {
  it("mengekspor konstanta REPORT_REASONS dan MAX_REPORT_NOTE_LENGTH sesuai spesifikasi", () => {
    expect(REPORT_REASONS).toEqual([
      "harassment",
      "unauthorized_photo",
      "inappropriate_content",
      "hate_speech",
      "spam_scam",
      "other",
    ]);
    expect(MAX_REPORT_NOTE_LENGTH).toBe(500);
  });

  it("menolak honeypot (honeypot atau website terisi atau bukan string) dengan INVALID_INPUT tanpa menyentuh Turnstile/repo", () => {
    const turnstile: TurnstileVerifier = {
      verify: vi.fn(() => ({ ok: true })),
    };
    const { deps, repo } = makeFixture({ turnstile });

    const trapPayloads: Array<Record<string, unknown>> = [
      { publicId: "pubgift00001", reason: "spam_scam", honeypot: "bot-field" },
      { publicId: "pubgift00001", reason: "spam_scam", website: "https://bot.test" },
      { publicId: "pubgift00001", reason: "spam_scam", honeypot: 123 },
      { publicId: "pubgift00001", reason: "spam_scam", website: { a: 1 } },
    ];

    for (const payload of trapPayloads) {
      const res = handleReport(payload, deps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
    }

    expect(turnstile.verify).not.toHaveBeenCalled();
    expect(repo.findGiftBySlugOrPublicId).not.toHaveBeenCalled();
    expect(repo.addReportRecord).not.toHaveBeenCalled();
  });

  it("memverifikasi Turnstile secara fail-closed (gagal -> FORBIDDEN, throw -> INTERNAL, sukses -> lanjut)", () => {
    const failVerifier: TurnstileVerifier = {
      verify: vi.fn(() => ({ ok: false, error: "Token tidak valid." })),
    };
    const failFix = makeFixture({ turnstile: failVerifier });
    const failRes = handleReport(
      {
        publicId: "pubgift00001",
        reason: "harassment",
        turnstileToken: "  bad-tok  ",
      },
      failFix.deps,
    );
    expect(failRes).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "Token tidak valid." },
    });
    expect(failVerifier.verify).toHaveBeenCalledWith("bad-tok");
    expect(failFix.repo.addReportRecord).not.toHaveBeenCalled();

    const failDefaultVerifier: TurnstileVerifier = {
      verify: vi.fn(() => ({ ok: false })),
    };
    const failDefaultFix = makeFixture({ turnstile: failDefaultVerifier });
    const failDefaultRes = handleReport(
      {
        publicId: "pubgift00001",
        reason: "harassment",
      },
      failDefaultFix.deps,
    );
    expect(failDefaultRes.ok).toBe(false);
    if (!failDefaultRes.ok) {
      expect(failDefaultRes.error.code).toBe("FORBIDDEN");
    }

    const throwVerifier: TurnstileVerifier = {
      verify: vi.fn(() => {
        throw new Error("network error");
      }),
    };
    const throwFix = makeFixture({ turnstile: throwVerifier });
    const throwRes = handleReport(
      {
        publicId: "pubgift00001",
        reason: "harassment",
        turnstileToken: "tok",
      },
      throwFix.deps,
    );
    expect(throwRes.ok).toBe(false);
    if (!throwRes.ok) {
      expect(throwRes.error.code).toBe("INTERNAL");
    }
    expect(throwFix.repo.addReportRecord).not.toHaveBeenCalled();

    const okVerifier: TurnstileVerifier = {
      verify: vi.fn(() => ({ ok: true })),
    };
    const okFix = makeFixture({ turnstile: okVerifier });
    const okRes = handleReport(
      {
        publicId: "pubgift00001",
        reason: "unauthorized_photo",
        note: "Foto pribadi tanpa izin.",
        turnstileToken: "  valid-token  ",
      },
      okFix.deps,
    );
    expect(okRes.ok).toBe(true);
    expect(okVerifier.verify).toHaveBeenCalledWith("valid-token");
    expect(okFix.savedReports).toHaveLength(1);
  });

  it("menolak publicId kosong/terlalu panjang, reason di luar daftar, note bukan string/>500 karakter, dan note berawalan formula", () => {
    const { deps, repo } = makeFixture();

    const invalidInputs: Array<Record<string, unknown>> = [
      { publicId: "", reason: "other" },
      { publicId: "   ", reason: "other" },
      { publicId: 12345, reason: "other" },
      { publicId: "a".repeat(121), reason: "other" },
      { publicId: "pubgift00001", reason: "" },
      { publicId: "pubgift00001", reason: "unknown_reason" },
      { publicId: "pubgift00001", reason: 42 },
      { publicId: "pubgift00001", reason: "other", note: 123 },
      { publicId: "pubgift00001", reason: "other", note: "x".repeat(501) },
      { publicId: "pubgift00001", reason: "other", note: "=SUM(A1:A5)" },
      { publicId: "pubgift00001", reason: "other", note: " =HYPERLINK(\"x\")" },
      { publicId: "pubgift00001", reason: "other", note: "+123456" },
      { publicId: "pubgift00001", reason: "other", note: "-catatan" },
      { publicId: "pubgift00001", reason: "other", note: "@admin" },
      { publicId: "pubgift00001", reason: "other", note: "\tcatatan berawalan tab" },
      { publicId: "pubgift00001", reason: "other", note: "\ncatatan berawalan newline" },
      { publicId: "pubgift00001", reason: "other", note: "\rcatatan berawalan cr" },
    ];

    for (const payload of invalidInputs) {
      const res = handleReport(payload, deps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
    }

    expect(repo.findGiftBySlugOrPublicId).not.toHaveBeenCalled();
    expect(repo.addReportRecord).not.toHaveBeenCalled();
  });

  it("menerima seluruh 6 alasan valid dan catatan tepat 500 karakter", () => {
    const gifts = REPORT_REASONS.map((_, idx) =>
      makeGift({
        publicId: `pubreason00${idx}`,
        orderCode: `TW-RSN0000${idx}`,
        customSlug: `slug-rsn-${idx}`,
      }),
    );
    const orders = REPORT_REASONS.map((_, idx) =>
      makeOrder({
        orderCode: `TW-RSN0000${idx}`,
        publicId: `pubreason00${idx}`,
      }),
    );
    const { deps, savedReports } = makeFixture({ gifts, orders });

    for (let i = 0; i < REPORT_REASONS.length; i += 1) {
      const res = handleReport(
        {
          publicId: `pubreason00${i}`,
          reason: REPORT_REASONS[i],
          note: i === 0 ? "a".repeat(500) : undefined,
        },
        deps,
      );
      expect(res.ok).toBe(true);
    }
    expect(savedReports).toHaveLength(REPORT_REASONS.length);
    expect(savedReports[0].note).toBe("a".repeat(500));
    expect(savedReports[1].note).toBe("");
  });

  it("menolak publicId tidak ditemukan, customSlug (bukan publicId), order hilang, atau order berstatus deleted dengan NOT_FOUND", () => {
    const { deps, repo } = makeFixture({
      gifts: [
        makeGift({
          publicId: "pubaktif0001",
          orderCode: "TW-ACT00001",
          customSlug: "slug-aktif",
        }),
        makeGift({
          publicId: "puborphan001",
          orderCode: "TW-MISSING1",
          customSlug: "slug-orphan",
        }),
        makeGift({
          publicId: "pubdeleted01",
          orderCode: "TW-DEL00001",
          customSlug: "slug-deleted",
        }),
      ],
      orders: [
        makeOrder({ orderCode: "TW-ACT00001", status: "active", publicId: "pubaktif0001" }),
        makeOrder({ orderCode: "TW-DEL00001", status: "deleted", publicId: "pubdeleted01" }),
      ],
    });

    for (const pid of [
      "pubtidakada01",
      "slug-aktif",
      "puborphan001",
      "pubdeleted01",
    ]) {
      const res = handleReport({ publicId: pid, reason: "spam_scam" }, deps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("NOT_FOUND");
      }
    }

    expect(repo.addReportRecord).not.toHaveBeenCalled();
  });

  it("menerapkan rate limit per-gift 5/jam (report:${cleanPid}, atomic: true) sebelum rate limit global tanpa menghabiskan kuota global", () => {
    const { deps, repo, cache } = makeFixture({
      gifts: [
        makeGift({ publicId: "pubspam00001", orderCode: "TW-SPM00001" }),
        makeGift({ publicId: "pubother0002", orderCode: "TW-OTH00002" }),
      ],
      orders: [
        makeOrder({ orderCode: "TW-SPM00001", publicId: "pubspam00001" }),
        makeOrder({ orderCode: "TW-OTH00002", publicId: "pubother0002" }),
      ],
    });

    for (let i = 0; i < 5; i += 1) {
      const res = handleReport(
        { publicId: "pubspam00001", reason: "spam_scam" },
        deps,
      );
      expect(res.ok).toBe(true);
    }

    expect(cache.get("report:pubspam00001")).not.toBeNull();
    expect(cache.withLockSpy).toHaveBeenCalledTimes(10);
    vi.clearAllMocks();

    const blocked = handleReport(
      { publicId: "pubspam00001", reason: "spam_scam" },
      deps,
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe("RATE_LIMITED");
    }
    // Hanya perGiftRl (1x withLock); globalRl tidak dipanggil dan kuota global tetap 5
    expect(cache.withLockSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(cache.get("report:global") ?? "{}").count).toBe(5);
    expect(repo.findGiftBySlugOrPublicId).not.toHaveBeenCalled();
    expect(repo.addReportRecord).not.toHaveBeenCalled();

    // Gift lain masih dapat dilaporkan
    const otherOk = handleReport(
      { publicId: "pubother0002", reason: "other" },
      deps,
    );
    expect(otherOk.ok).toBe(true);
  });

  it("menormalisasi segmen cache per-gift via sanitizeCacheSegment untuk karakter tidak aman dan panjang > 64", () => {
    const { deps, cache } = makeFixture();

    const dirtyRes = handleReport(
      { publicId: "pub/gift?0001#x", reason: "spam_scam" },
      deps,
    );
    expect(dirtyRes.ok).toBe(false);
    expect(cache.get("report:pubgift0001x")).not.toBeNull();
    expect(cache.get("report:pub/gift?0001#x")).toBeNull();

    const longPid = "a".repeat(70);
    const longRes = handleReport(
      { publicId: longPid, reason: "spam_scam" },
      deps,
    );
    expect(longRes.ok).toBe(false);
    expect(cache.get(`report:${"a".repeat(64)}`)).not.toBeNull();
    expect(cache.get(`report:${longPid}`)).toBeNull();
  });

  it("menerapkan rate limit global 20/jam (atomic: true via withLock) lintas gift dan menolak ke-21 dengan RATE_LIMITED", () => {
    const gifts: GiftRecord[] = [];
    const orders: OrderRecord[] = [];
    for (let i = 0; i < 6; i += 1) {
      const pid = `pubglob0000${i}`;
      const code = `TW-GLB0000${i}`;
      gifts.push(makeGift({ publicId: pid, orderCode: code, customSlug: `slug-g-${i}` }));
      orders.push(makeOrder({ orderCode: code, publicId: pid }));
    }

    const { deps, repo, cache } = makeFixture({ gifts, orders });

    // 4 gift x 5 laporan = 20 laporan (masing-masing 1x per-gift + 1x global = 40 withLock)
    for (let i = 0; i < 20; i += 1) {
      const giftIdx = Math.floor(i / 5);
      const res = handleReport(
        { publicId: `pubglob0000${giftIdx}`, reason: "inappropriate_content" },
        deps,
      );
      expect(res.ok).toBe(true);
    }

    expect(cache.withLockSpy).toHaveBeenCalledTimes(40);
    vi.clearAllMocks();

    const blocked = handleReport(
      { publicId: "pubglob00005", reason: "inappropriate_content" },
      deps,
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe("RATE_LIMITED");
    }
    expect(cache.withLockSpy).toHaveBeenCalledTimes(2);
    expect(repo.findGiftBySlugOrPublicId).not.toHaveBeenCalled();
    expect(repo.addReportRecord).not.toHaveBeenCalled();
  });

  it("menyimpan baris ke Reports dengan format rpt_..., status open, dan melepas cache.withLock SEBELUM memanggil addReportRecord", () => {
    const { deps, savedReports, callOrder } = makeFixture();
    const expectedCreatedAt = new Date(BASE_NOW_MS).toISOString();

    const res = handleReport(
      {
        publicId: "  pubgift00001  ",
        reason: "hate_speech",
        note: "  Mengandung kata kasar  ",
      },
      deps,
    );

    expect(res.ok).toBe(true);
    if (!res.ok) {
      throw new Error("Seharusnya berhasil membuat laporan");
    }

    expect(res.data.reportId).toMatch(/^rpt_[23456789abcdefghjkmnpqrstuvwxyz]{12}$/);
    expect(res.data.status).toBe("open");
    expect(res.data.createdAt).toBe(expectedCreatedAt);

    expect(savedReports).toEqual([
      {
        reportId: res.data.reportId,
        publicId: "pubgift00001",
        reason: "hate_speech",
        note: "Mengandung kata kasar",
        status: "open",
        createdAt: expectedCreatedAt,
      },
    ]);

    // Kritis: setiap cache.withLock (per-gift lalu global) harus selesai SEBELUM addReportRecord (tidak bersarang!)
    expect(callOrder).toEqual([
      "cache:withLock:enter",
      "cache:withLock:exit",
      "cache:withLock:enter",
      "cache:withLock:exit",
      "repo:addReportRecord",
    ]);
  });

  it("meneruskan error SERVER_BUSY bila cache.withLock gagal memperoleh kunci", () => {
    const { deps, cache } = makeFixture();
    cache.withLock = () => {
      throw new Error("SERVER_BUSY");
    };

    expect(() =>
      handleReport({ publicId: "pubgift00001", reason: "other" }, deps),
    ).toThrow("SERVER_BUSY");
  });
});
