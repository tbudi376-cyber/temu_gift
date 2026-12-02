import { describe, expect, it, vi } from "vitest";
import {
  handleGetGift,
  handleGetPublicConfig,
  handleUnlock,
  handleView,
  type AssetRecord,
  type GiftRecord,
  type GiftRepository,
  type HandlerDeps,
  type MusicTrackRecord,
  type OrderRecord,
  type TemplateRecord,
} from "../src/core/handlers";
import type { CacheStore } from "../src/core/ratelimit";
import { createUnlockToken, hashGiftPassword } from "../src/core/tokens";

const TEST_SECRET = "rahasia-uji-temu-waktu-minimal-32-karakter";
const BASE_NOW_MS = 1_790_000_000_000;

class MemoryCacheStore implements CacheStore {
  private map = new Map<string, { value: string; expiresAtMs: number }>();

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
}

function makeSampleContentJson(overrides?: Record<string, unknown>): string {
  return JSON.stringify({
    meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
    recipient: { name: "Sari Rahmawati", nickname: "Sari" },
    sender: { name: "Bimo Pratama" },
    music: { mode: "library", trackId: "trk_ulang_tahun_1" },
    photos: [{ assetId: "ast_rahasia_01", caption: "Kopi sore" }],
    scenes: {
      intro: { lines: ["Hai Sari", "Selamat ulang tahun"] },
      quiz: {
        enabled: true,
        questions: [
          {
            q: "Kafe mana tempat kita merayakan kelulusan?",
            options: ["Kopi Senja", "Kedai Pagi"],
            correctIndex: 0,
          },
        ],
      },
      letter: {
        enabled: true,
        paragraphs: [
          "Semoga langkahmu di tahun baru ini selalu dimudahkan dan penuh tawa.",
        ],
        signature: "Sahabatmu, Bimo",
      },
      finale: {
        headline: "Selamat Bertambah Usia",
        polaroidPhotoIndex: 0,
        polaroidCaption: "Kenangan baik",
      },
    },
    ...overrides,
  });
}

function makeFixture(opts?: {
  gifts?: GiftRecord[];
  orders?: OrderRecord[];
  assets?: AssetRecord[];
  templates?: TemplateRecord[];
  musicTracks?: MusicTrackRecord[];
  settings?: Record<string, string>;
  hmacSecret?: string | Error;
  initialNowMs?: number;
}) {
  let nowMs = opts?.initialNowMs ?? BASE_NOW_MS;
  const cache = new MemoryCacheStore(() => nowMs);

  const gifts = opts?.gifts ?? [];
  const orders = opts?.orders ?? [];
  const assets = opts?.assets ?? [];
  const templates = opts?.templates ?? [
    {
      id: "birthday-story",
      name: "Birthday Story",
      description: "Kejutan ulang tahun bertahap.",
      schemaVersion: 1,
      isActive: true,
      sortOrder: 1,
    },
  ];
  const musicTracks = opts?.musicTracks ?? [
    {
      trackId: "trk_ulang_tahun_1",
      title: "Pagi Hangat",
      artist: "Studio Fiktif",
      licenseSource: "CC0",
      licenseUrl: "https://example.test/cc0",
      filePath: "/music/pagi-hangat.mp3",
      mood: "hangat",
      durationSec: 120,
      isActive: true,
    },
  ];
  const settings = opts?.settings ?? {
    price_idr: "35000",
    admin_wa: "6281234567890",
    qris_url: "https://example.test/qris.png",
    pay_instructions: "Transfer sesuai nominal.",
    terms_version: "2026-10-v1",
    active_days: "365",
    draft_days: "7",
    grace_days: "30",
  };

  const repo: GiftRepository = {
    readSettingsMap: vi.fn(() => ({ ...settings })),
    listActiveTemplates: vi.fn(() => templates.filter((t) => t.isActive)),
    listActiveMusicTracks: vi.fn(() => musicTracks.filter((m) => m.isActive)),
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
    findPhotoAssetsByOrderCode: vi.fn((orderCode: string) =>
      assets.filter((a) => a.orderCode === orderCode && a.kind === "photo"),
    ),
    incrementGiftViewCount: vi.fn((publicId: string, nowIso: string) => {
      const target = gifts.find((g) => g.publicId === publicId);
      if (!target) {
        return 0;
      }
      target.viewCount += 1;
      if (!target.firstViewedAt) {
        target.firstViewedAt = nowIso;
      }
      target.lastViewedAt = nowIso;
      return target.viewCount;
    }),
  };

  const deps: HandlerDeps = {
    repo,
    cache,
    getHmacSecret: () => {
      if (opts?.hmacSecret instanceof Error) {
        throw opts.hmacSecret;
      }
      return opts?.hmacSecret ?? TEST_SECRET;
    },
    nowMs: () => nowMs,
  };

  return {
    deps,
    repo,
    cache,
    advanceMs: (delta: number) => {
      nowMs += delta;
    },
  };
}

describe("handleGetPublicConfig", () => {
  it("mengembalikan konfigurasi publik lengkap dan memakai cache selama 5 menit", () => {
    const { deps, repo, advanceMs } = makeFixture();

    const res1 = handleGetPublicConfig(deps);
    expect(res1.ok).toBe(true);
    if (res1.ok) {
      expect(res1.data.priceIdr).toBe(35000);
      expect(res1.data.adminWa).toBe("6281234567890");
      expect(res1.data.qrisUrl).toBe("https://example.test/qris.png");
      expect(res1.data.payInstructions).toBe("Transfer sesuai nominal.");
      expect(res1.data.termsVersion).toBe("2026-10-v1");
      expect(res1.data.activeDays).toBe(365);
      expect(res1.data.draftDays).toBe(7);
      expect(res1.data.graceDays).toBe(30);
      expect(res1.data.templates).toHaveLength(1);
      expect(res1.data.musicTracks).toHaveLength(1);
    }

    // Panggilan kedua dalam 5 menit harus membaca dari cache
    advanceMs(60 * 1000);
    const res2 = handleGetPublicConfig(deps);
    expect(res2).toEqual(res1);
    expect(repo.readSettingsMap).toHaveBeenCalledTimes(1);
    expect(repo.listActiveTemplates).toHaveBeenCalledTimes(1);
    expect(repo.listActiveMusicTracks).toHaveBeenCalledTimes(1);

    // Setelah TTL 5 menit lewat, baca ulang dari Sheet
    advanceMs(5 * 60 * 1000);
    const res3 = handleGetPublicConfig(deps);
    expect(res3.ok).toBe(true);
    expect(repo.readSettingsMap).toHaveBeenCalledTimes(2);
  });

  it("membaca seluruh kunci Settings kustom, mengurutkan template aktif, dan menyaring Music hanya isActive === true", () => {
    const rawTracks: MusicTrackRecord[] = [
      {
        trackId: "trk_aktif_1",
        title: "Senja Pelan",
        artist: "Studio Fiktif A",
        licenseSource: "CC0",
        licenseUrl: "https://example.test/cc0-1",
        filePath: "/music/senja-pelan.mp3",
        mood: "hangat",
        durationSec: 110,
        isActive: true,
      },
      {
        trackId: "trk_nonaktif_2",
        title: "Arsip Lama",
        artist: "Studio Fiktif B",
        licenseSource: "CC-BY",
        licenseUrl: "https://example.test/ccby-2",
        filePath: "/music/arsip-lama.mp3",
        mood: "tenang",
        durationSec: 95,
        isActive: false,
      },
      {
        trackId: "trk_aktif_3",
        title: "Pagi Cerah",
        artist: "Studio Fiktif C",
        licenseSource: "CC0",
        licenseUrl: "https://example.test/cc0-3",
        filePath: "/music/pagi-cerah.mp3",
        mood: "ceria",
        durationSec: 130,
        isActive: true,
      },
    ];
    const rawTemplates: TemplateRecord[] = [
      {
        id: "letter-v2",
        name: "Letter",
        description: "Surat",
        schemaVersion: 1,
        isActive: true,
        sortOrder: 2,
      },
      {
        id: "inactive-tpl",
        name: "Nonaktif",
        description: "Tidak tampil",
        schemaVersion: 1,
        isActive: false,
        sortOrder: 0,
      },
      {
        id: "birthday-story",
        name: "Birthday Story",
        description: "Kejutan ulang tahun",
        schemaVersion: 1,
        isActive: true,
        sortOrder: 1,
      },
    ];

    const { deps, repo } = makeFixture({
      settings: {
        price_idr: "49000",
        admin_wa: "  628999888777  ",
        qris_url: "  https://example.test/qris-baru.png  ",
        pay_instructions: "  Scan QRIS lalu unggah bukti bayar.  ",
        terms_version: "  2026-12-v2  ",
        active_days: "180",
        draft_days: "14",
        grace_days: "45",
      },
      templates: rawTemplates,
      musicTracks: rawTracks,
    });
    // Simulasikan repo yang mengembalikan campuran aktif & nonaktif untuk memastikan filter defensif di handler
    repo.listActiveMusicTracks = vi.fn(() => rawTracks);
    repo.listActiveTemplates = vi.fn(() => rawTemplates);

    const res = handleGetPublicConfig(deps);
    expect(res.ok).toBe(true);
    if (!res.ok) {
      throw new Error("Seharusnya mengembalikan konfigurasi publik");
    }
    expect(res.data).toEqual({
      priceIdr: 49000,
      adminWa: "628999888777",
      qrisUrl: "https://example.test/qris-baru.png",
      payInstructions: "Scan QRIS lalu unggah bukti bayar.",
      termsVersion: "2026-12-v2",
      activeDays: 180,
      draftDays: 14,
      graceDays: 45,
      templates: [
        expect.objectContaining({ id: "birthday-story", sortOrder: 1 }),
        expect.objectContaining({ id: "letter-v2", sortOrder: 2 }),
      ],
      musicTracks: [
        expect.objectContaining({ trackId: "trk_aktif_1", isActive: true }),
        expect.objectContaining({ trackId: "trk_aktif_3", isActive: true }),
      ],
    });
    expect(res.data.musicTracks.map((m) => m.trackId)).toEqual([
      "trk_aktif_1",
      "trk_aktif_3",
    ]);
  });
});

describe("handleGetGift", () => {
  const futureIso = new Date(BASE_NOW_MS + 30 * 24 * 60 * 60 * 1000).toISOString();

  it("mengembalikan gift aktif tanpa password dalam satu respons lengkap", () => {
    const gift: GiftRecord = {
      publicId: "pub_sari_01",
      orderCode: "TW-ABCD2345",
      customSlug: "demo-sari-bimo",
      contentJson: makeSampleContentJson(),
      themeJson: JSON.stringify({ presetId: "midnight-gold", motion: "cinematic" }),
      passwordHash: "",
      passwordSalt: "",
      passwordHint: "",
      activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
      expiresAt: futureIso,
      isSuspended: false,
      viewCount: 0,
      firstViewedAt: "",
      lastViewedAt: "",
    };
    const order: OrderRecord = {
      orderCode: "TW-ABCD2345",
      templateId: "birthday-story",
      status: "active",
      publicId: "pub_sari_01",
    };
    const assets: AssetRecord[] = [
      {
        assetId: "ast_rahasia_01",
        orderCode: "TW-ABCD2345",
        kind: "photo",
        driveFileId: "1DRV_PHOTO_PUBLIC_01",
        mime: "image/jpeg",
        sizeBytes: 120_000,
      },
      {
        assetId: "ast_proof_99",
        orderCode: "TW-ABCD2345",
        kind: "payment_proof",
        driveFileId: "1DRV_PROOF_PRIVATE",
        mime: "image/png",
        sizeBytes: 50_000,
      },
    ];

    const { deps } = makeFixture({ gifts: [gift], orders: [order], assets });
    const res = handleGetGift({ slug: "demo-sari-bimo/" }, deps);

    expect(res.ok).toBe(true);
    if (res.ok && !res.data.locked) {
      expect(res.data.locked).toBe(false);
      expect(res.data.publicId).toBe("pub_sari_01");
      expect(res.data.templateId).toBe("birthday-story");
      expect(res.data.theme).toEqual({
        presetId: "midnight-gold",
        motion: "cinematic",
      });
      expect((res.data.content.recipient as { name: string }).name).toBe(
        "Sari Rahmawati",
      );
      expect(res.data.photoUrls).toEqual({
        ast_rahasia_01:
          "https://drive.google.com/thumbnail?id=1DRV_PHOTO_PUBLIC_01&sz=w1600",
      });
      expect(res.data.musicTrack?.trackId).toBe("trk_ulang_tahun_1");
      expect(res.data.expiresAt).toBe(futureIso);
    } else {
      throw new Error("Seharusnya mengembalikan gift terbuka");
    }
  });

  it("KEAMANAN: gift ber-password TANPA unlockToken hanya mengembalikan {locked, publicId, templateId, theme, hint} tanpa konten atau ID foto", () => {
    const salt = "salt-demo-1234";
    const passwordHash = hashGiftPassword(TEST_SECRET, salt, "bintang25");
    const gift: GiftRecord = {
      publicId: "pub_sari_kunci",
      orderCode: "TW-LOCK1234",
      customSlug: "demo-sari-kunci",
      contentJson: makeSampleContentJson(),
      themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
      passwordHash,
      passwordSalt: salt,
      passwordHint: "Nama benda langit + tanggal jadian",
      activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
      expiresAt: futureIso,
      isSuspended: false,
      viewCount: 0,
      firstViewedAt: "",
      lastViewedAt: "",
    };
    const order: OrderRecord = {
      orderCode: "TW-LOCK1234",
      templateId: "birthday-story",
      status: "active",
      publicId: "pub_sari_kunci",
    };
    const assets: AssetRecord[] = [
      {
        assetId: "ast_rahasia_01",
        orderCode: "TW-LOCK1234",
        kind: "photo",
        driveFileId: "1DRV_SECRET_PHOTO_ID_XYZ",
        mime: "image/jpeg",
        sizeBytes: 150_000,
      },
    ];

    const { deps, repo } = makeFixture({
      gifts: [gift],
      orders: [order],
      assets,
    });

    const res = handleGetGift({ slug: "demo-sari-kunci" }, deps);
    expect(res.ok).toBe(true);
    if (!res.ok) {
      throw new Error("Seharusnya ok: true dengan locked: true");
    }

    expect(res.data).toEqual({
      locked: true,
      publicId: "pub_sari_kunci",
      templateId: "birthday-story",
      theme: { presetId: "rose", motion: "calm" },
      hint: "Nama benda langit + tanggal jadian",
    });

    // Asersi eksplisit anti-kebocoran
    expect(Object.keys(res.data).sort()).toEqual(
      ["locked", "publicId", "templateId", "theme", "hint"].sort(),
    );

    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain("Sari Rahmawati");
    expect(serialized).not.toContain("Bimo Pratama");
    expect(serialized).not.toContain("Semoga langkahmu di tahun baru ini");
    expect(serialized).not.toContain("Kafe mana tempat kita");
    expect(serialized).not.toContain("ast_rahasia_01");
    expect(serialized).not.toContain("1DRV_SECRET_PHOTO_ID_XYZ");

    expect(repo.findPhotoAssetsByOrderCode).toHaveBeenCalledTimes(0);
    expect(repo.listActiveMusicTracks).toHaveBeenCalledTimes(0);
  });

  it("gift ber-password dengan unlockToken salah, kedaluwarsa, atau milik gift lain tetap terkunci tanpa kebocoran", () => {
    const salt = "salt-demo-5678";
    const passwordHash = hashGiftPassword(TEST_SECRET, salt, "bintang25");
    const gift: GiftRecord = {
      publicId: "pub_sari_kunci",
      orderCode: "TW-LOCK1234",
      customSlug: "demo-sari-kunci",
      contentJson: makeSampleContentJson(),
      themeJson: JSON.stringify({ presetId: "sage", motion: "calm" }),
      passwordHash,
      passwordSalt: salt,
      passwordHint: "Petunjuk",
      activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
      expiresAt: futureIso,
      isSuspended: false,
      viewCount: 0,
      firstViewedAt: "",
      lastViewedAt: "",
    };
    const order: OrderRecord = {
      orderCode: "TW-LOCK1234",
      templateId: "birthday-story",
      status: "active",
      publicId: "pub_sari_kunci",
    };
    const assets: AssetRecord[] = [
      {
        assetId: "ast_rahasia_01",
        orderCode: "TW-LOCK1234",
        kind: "photo",
        driveFileId: "1DRV_SECRET_PHOTO_ID_XYZ",
        mime: "image/jpeg",
        sizeBytes: 150_000,
      },
    ];

    const { deps, repo } = makeFixture({ gifts: [gift], orders: [order], assets });

    const expiredToken = createUnlockToken(
      TEST_SECRET,
      "pub_sari_kunci",
      BASE_NOW_MS - 10_000,
      1000,
    ).token;
    const otherGiftToken = createUnlockToken(
      TEST_SECRET,
      "pub_gift_lain",
      BASE_NOW_MS,
    ).token;

    for (const badToken of ["token.palsu", expiredToken, otherGiftToken]) {
      const res = handleGetGift(
        { slug: "demo-sari-kunci", unlockToken: badToken },
        deps,
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.locked).toBe(true);
        expect(Object.keys(res.data).sort()).toEqual(
          ["locked", "publicId", "templateId", "theme", "hint"].sort(),
        );
        expect(JSON.stringify(res)).not.toContain("1DRV_SECRET_PHOTO_ID_XYZ");
        expect(JSON.stringify(res)).not.toContain("Sari Rahmawati");
      }
    }

    expect(repo.findPhotoAssetsByOrderCode).toHaveBeenCalledTimes(0);
  });

  it("KEAMANAN: menolak unlockToken dengan panjang > 512 karakter tanpa membocorkan konten", () => {
    const salt = "salt-demo-9999";
    const passwordHash = hashGiftPassword(TEST_SECRET, salt, "bintang25");
    const gift: GiftRecord = {
      publicId: "pub_sari_kunci",
      orderCode: "TW-LOCK1234",
      customSlug: "demo-sari-kunci",
      contentJson: makeSampleContentJson(),
      themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
      passwordHash,
      passwordSalt: salt,
      passwordHint: "Petunjuk",
      activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
      expiresAt: futureIso,
      isSuspended: false,
      viewCount: 0,
      firstViewedAt: "",
      lastViewedAt: "",
    };
    const order: OrderRecord = {
      orderCode: "TW-LOCK1234",
      templateId: "birthday-story",
      status: "active",
      publicId: "pub_sari_kunci",
    };

    const { deps } = makeFixture({ gifts: [gift], orders: [order] });
    const validToken = createUnlockToken(
      TEST_SECRET,
      "pub_sari_kunci",
      BASE_NOW_MS,
    ).token;
    const oversizedToken = `${validToken}.${"x".repeat(520)}`;

    const res = handleGetGift(
      { slug: "demo-sari-kunci", unlockToken: oversizedToken },
      deps,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.locked).toBe(true);
      expect(JSON.stringify(res)).not.toContain("Sari Rahmawati");
    }
  });

  it("menangani status EXPIRED, SUSPENDED, dan NOT_FOUND sesuai aturan mesin status", () => {
    const futureIsoLocal = new Date(BASE_NOW_MS + 10_000_000).toISOString();
    const pastIso = new Date(BASE_NOW_MS - 10_000).toISOString();

    const { deps } = makeFixture({
      gifts: [
        {
          publicId: "pub_exp_status",
          orderCode: "TW-EXP1",
          customSlug: "slug-exp-status",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: pastIso,
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_exp_date",
          orderCode: "TW-EXP2",
          customSlug: "slug-exp-date",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: pastIso,
          expiresAt: pastIso,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_susp",
          orderCode: "TW-SUSP",
          customSlug: "slug-susp",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: pastIso,
          expiresAt: futureIsoLocal,
          isSuspended: true,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_draft",
          orderCode: "TW-DRAFT",
          customSlug: "slug-draft",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: "",
          expiresAt: "",
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_orphan",
          orderCode: "TW-MISSING-ORDER",
          customSlug: "slug-orphan",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: "",
          expiresAt: "",
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_in_review",
          orderCode: "TW-REVIEW",
          customSlug: "slug-review",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: "",
          expiresAt: "",
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_rejected",
          orderCode: "TW-REJECT",
          customSlug: "slug-rejected",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: "",
          expiresAt: "",
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_deleted",
          orderCode: "TW-DEL",
          customSlug: "slug-deleted",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: "",
          expiresAt: "",
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        { orderCode: "TW-EXP1", templateId: "birthday-story", status: "expired", publicId: "pub_exp_status" },
        { orderCode: "TW-EXP2", templateId: "birthday-story", status: "active", publicId: "pub_exp_date" },
        { orderCode: "TW-SUSP", templateId: "birthday-story", status: "active", publicId: "pub_susp" },
        { orderCode: "TW-DRAFT", templateId: "birthday-story", status: "draft", publicId: "pub_draft" },
        { orderCode: "TW-REVIEW", templateId: "birthday-story", status: "in_review", publicId: "pub_in_review" },
        { orderCode: "TW-REJECT", templateId: "birthday-story", status: "rejected", publicId: "pub_rejected" },
        { orderCode: "TW-DEL", templateId: "birthday-story", status: "deleted", publicId: "pub_deleted" },
      ],
    });

    const rExp1 = handleGetGift({ slug: "slug-exp-status" }, deps);
    expect(rExp1.ok).toBe(false);
    if (!rExp1.ok) expect(rExp1.error.code).toBe("EXPIRED");

    const rExp2 = handleGetGift({ slug: "slug-exp-date" }, deps);
    expect(rExp2.ok).toBe(false);
    if (!rExp2.ok) expect(rExp2.error.code).toBe("EXPIRED");

    const rSusp = handleGetGift({ slug: "slug-susp" }, deps);
    expect(rSusp.ok).toBe(false);
    if (!rSusp.ok) expect(rSusp.error.code).toBe("SUSPENDED");

    for (const missingSlug of [
      "tidak-ada",
      "slug-draft",
      "slug-review",
      "slug-rejected",
      "slug-deleted",
      "slug-orphan",
    ]) {
      const rMissing = handleGetGift({ slug: missingSlug }, deps);
      expect(rMissing.ok).toBe(false);
      if (!rMissing.ok) expect(rMissing.error.code).toBe("NOT_FOUND");
    }
  });

  it("melakukan fallback tema aman saat themeJson korup dan mengembalikan INTERNAL saat contentJson korup", () => {
    const futureIsoLocal = new Date(BASE_NOW_MS + 10_000_000).toISOString();
    const { deps } = makeFixture({
      gifts: [
        {
          publicId: "pub_legacy_theme",
          orderCode: "TW-LEG1",
          customSlug: "slug-legacy-theme",
          contentJson: makeSampleContentJson(),
          themeJson: "{korup",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_corrupt_content",
          orderCode: "TW-COR1",
          customSlug: "slug-corrupt-content",
          contentJson: "{bukan-json",
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        { orderCode: "TW-LEG1", templateId: "birthday-story", status: "active", publicId: "pub_legacy_theme" },
        { orderCode: "TW-COR1", templateId: "birthday-story", status: "active", publicId: "pub_corrupt_content" },
      ],
    });

    const themeFallbackRes = handleGetGift({ slug: "slug-legacy-theme" }, deps);
    expect(themeFallbackRes.ok).toBe(true);
    if (themeFallbackRes.ok) {
      expect(themeFallbackRes.data.theme).toEqual({
        presetId: "rose",
        motion: "calm",
      });
    }

    const corruptContentRes = handleGetGift({ slug: "slug-corrupt-content" }, deps);
    expect(corruptContentRes.ok).toBe(false);
    if (!corruptContentRes.ok) {
      expect(corruptContentRes.error.code).toBe("INTERNAL");
    }
  });

  it("menolak slug kosong atau melebihi batas dengan INVALID_INPUT dan menangani HMAC_SECRET hilang dengan INTERNAL", () => {
    const salt = "salt-secret-test";
    const passwordHash = hashGiftPassword(TEST_SECRET, salt, "bintang25");
    const { deps } = makeFixture({
      gifts: [
        {
          publicId: "pub_sari_kunci",
          orderCode: "TW-LOCK1234",
          customSlug: "demo-sari-kunci",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash,
          passwordSalt: salt,
          passwordHint: "Hint",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: new Date(BASE_NOW_MS + 100_000).toISOString(),
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        {
          orderCode: "TW-LOCK1234",
          templateId: "birthday-story",
          status: "active",
          publicId: "pub_sari_kunci",
        },
      ],
      hmacSecret: new Error("HMAC_SECRET belum diatur."),
    });

    const invalidSlugRes = handleGetGift({ slug: "   " }, deps);
    expect(invalidSlugRes.ok).toBe(false);
    if (!invalidSlugRes.ok) {
      expect(invalidSlugRes.error.code).toBe("INVALID_INPUT");
    }

    const noSecretRes = handleGetGift({ slug: "demo-sari-kunci" }, deps);
    expect(noSecretRes.ok).toBe(false);
    if (!noSecretRes.ok) {
      expect(noSecretRes.error.code).toBe("INTERNAL");
    }
  });

  it("KEAMANAN (fail-closed): mengembalikan INTERNAL saat passwordHash terisi tetapi passwordSalt kosong tanpa membocorkan konten atau aset", () => {
    const futureIsoLocal = new Date(BASE_NOW_MS + 10_000_000).toISOString();
    const { deps, repo } = makeFixture({
      gifts: [
        {
          publicId: "pub_partial_corrupt",
          orderCode: "TW-PARTIAL1",
          customSlug: "slug-partial-corrupt",
          contentJson: makeSampleContentJson(),
          themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
          passwordHash: "deadbeef1234567890",
          passwordSalt: "",
          passwordHint: "Hint",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        {
          orderCode: "TW-PARTIAL1",
          templateId: "birthday-story",
          status: "active",
          publicId: "pub_partial_corrupt",
        },
      ],
      assets: [
        {
          assetId: "ast_rahasia_01",
          orderCode: "TW-PARTIAL1",
          kind: "photo",
          driveFileId: "1DRV_SECRET_PHOTO_ID_XYZ",
          mime: "image/jpeg",
          sizeBytes: 120_000,
        },
      ],
    });

    const getRes = handleGetGift({ slug: "slug-partial-corrupt" }, deps);
    expect(getRes.ok).toBe(false);
    if (!getRes.ok) {
      expect(getRes.error.code).toBe("INTERNAL");
    }
    const serialized = JSON.stringify(getRes);
    expect(serialized).not.toContain("Sari Rahmawati");
    expect(serialized).not.toContain("1DRV_SECRET_PHOTO_ID_XYZ");
    expect(repo.findPhotoAssetsByOrderCode).toHaveBeenCalledTimes(0);

    const unlockRes = handleUnlock(
      { slug: "slug-partial-corrupt", password: "apa" },
      deps,
    );
    expect(unlockRes.ok).toBe(false);
    if (!unlockRes.ok) {
      expect(unlockRes.error.code).toBe("INTERNAL");
    }
  });

  it("KEAMANAN (fail-closed): mengembalikan INTERNAL saat passwordHash kosong tetapi passwordSalt terisi tanpa membocorkan konten atau aset", () => {
    const futureIsoLocal = new Date(BASE_NOW_MS + 10_000_000).toISOString();
    const { deps, repo } = makeFixture({
      gifts: [
        {
          publicId: "pub_orphan_salt",
          orderCode: "TW-ORPHAN1",
          customSlug: "slug-orphan-salt",
          contentJson: makeSampleContentJson(),
          themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
          passwordHash: "",
          passwordSalt: "salt-yatim",
          passwordHint: "Hint",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        {
          orderCode: "TW-ORPHAN1",
          templateId: "birthday-story",
          status: "active",
          publicId: "pub_orphan_salt",
        },
      ],
      assets: [
        {
          assetId: "ast_rahasia_01",
          orderCode: "TW-ORPHAN1",
          kind: "photo",
          driveFileId: "1DRV_SECRET_PHOTO_ID_XYZ",
          mime: "image/jpeg",
          sizeBytes: 120_000,
        },
      ],
    });

    const getRes = handleGetGift({ slug: "slug-orphan-salt" }, deps);
    expect(getRes.ok).toBe(false);
    if (!getRes.ok) {
      expect(getRes.error.code).toBe("INTERNAL");
    }
    const serialized = JSON.stringify(getRes);
    expect(serialized).not.toContain("Sari Rahmawati");
    expect(serialized).not.toContain("1DRV_SECRET_PHOTO_ID_XYZ");
    expect(repo.findPhotoAssetsByOrderCode).toHaveBeenCalledTimes(0);

    const unlockRes = handleUnlock(
      { slug: "slug-orphan-salt", password: "apa" },
      deps,
    );
    expect(unlockRes.ok).toBe(false);
    if (!unlockRes.ok) {
      expect(unlockRes.error.code).toBe("INTERNAL");
    }
  });

  it("mengabaikan aset milik order lain dan menolak gift dengan publicId kosong", () => {
    const futureIsoLocal = new Date(BASE_NOW_MS + 10_000_000).toISOString();
    const { deps } = makeFixture({
      gifts: [
        {
          publicId: "pub_valid_1",
          orderCode: "TW-OWN1",
          customSlug: "slug-own-assets",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "   ",
          orderCode: "TW-NOPID",
          customSlug: "slug-empty-pid",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIsoLocal,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        { orderCode: "TW-OWN1", templateId: "birthday-story", status: "active", publicId: "pub_valid_1" },
        { orderCode: "TW-NOPID", templateId: "birthday-story", status: "active", publicId: "" },
      ],
      assets: [
        {
          assetId: " ast_milik_sendiri ",
          orderCode: "TW-OWN1",
          kind: "photo",
          driveFileId: "1DRV_OWN",
          mime: "image/jpeg",
          sizeBytes: 1000,
        },
        {
          assetId: "ast_milik_asing",
          orderCode: "TW-OTHER",
          kind: "photo",
          driveFileId: "1DRV_OTHER",
          mime: "image/jpeg",
          sizeBytes: 1000,
        },
      ],
    });
    // Simulasikan repo yang mengembalikan aset lintas order
    (deps.repo.findPhotoAssetsByOrderCode as ReturnType<typeof vi.fn>).mockImplementationOnce(
      () => [
        {
          assetId: " ast_milik_sendiri ",
          orderCode: "TW-OWN1",
          kind: "photo",
          driveFileId: "1DRV_OWN",
          mime: "image/jpeg",
          sizeBytes: 1000,
        },
        {
          assetId: "ast_milik_asing",
          orderCode: "TW-OTHER",
          kind: "photo",
          driveFileId: "1DRV_OTHER",
          mime: "image/jpeg",
          sizeBytes: 1000,
        },
      ],
    );

    const res = handleGetGift({ slug: "slug-own-assets" }, deps);
    expect(res.ok).toBe(true);
    if (res.ok && !res.data.locked) {
      expect(res.data.photoUrls).toEqual({
        ast_milik_sendiri: "https://drive.google.com/thumbnail?id=1DRV_OWN&sz=w1600",
      });
    }

    const emptyPidRes = handleGetGift({ slug: "slug-empty-pid" }, deps);
    expect(emptyPidRes.ok).toBe(false);
    if (!emptyPidRes.ok) {
      expect(emptyPidRes.error.code).toBe("NOT_FOUND");
    }
  });
});

describe("handleUnlock", () => {
  const futureIso = new Date(BASE_NOW_MS + 30 * 24 * 60 * 60 * 1000).toISOString();

  function setupLockedGift(hmacSecret?: string | Error) {
    const salt = "salt-unlock-1";
    const passwordHash = hashGiftPassword(TEST_SECRET, salt, "bintang25");
    return makeFixture({
      gifts: [
        {
          publicId: "pub_unlock_1",
          orderCode: "TW-UNLK1234",
          customSlug: "demo-sari-kunci",
          contentJson: makeSampleContentJson(),
          themeJson: JSON.stringify({ presetId: "sunset", motion: "playful" }),
          passwordHash,
          passwordSalt: salt,
          passwordHint: "Benda langit",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIso,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        {
          orderCode: "TW-UNLK1234",
          templateId: "birthday-story",
          status: "active",
          publicId: "pub_unlock_1",
        },
      ],
      assets: [
        {
          assetId: "ast_rahasia_01",
          orderCode: "TW-UNLK1234",
          kind: "photo",
          driveFileId: "1DRV_UNLOCKED_PHOTO_01",
          mime: "image/jpeg",
          sizeBytes: 111_000,
        },
      ],
      hmacSecret,
    });
  }

  it("password salah -> FORBIDDEN, percobaan ke-6 dalam 15 menit -> RATE_LIMITED, password benar -> unlockToken + membuka getGift", () => {
    const { deps } = setupLockedGift();

    for (let i = 0; i < 4; i += 1) {
      const failRes = handleUnlock(
        { slug: "demo-sari-kunci", password: "salah" },
        deps,
      );
      expect(failRes.ok).toBe(false);
      if (!failRes.ok) {
        expect(failRes.error.code).toBe("FORBIDDEN");
      }
    }

    // Percobaan ke-5 (masih dalam kuota 5) dengan password benar berhasil
    const okRes = handleUnlock(
      { slug: "demo-sari-kunci", password: "bintang25" },
      deps,
    );
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) {
      throw new Error("Seharusnya berhasil unlock pada percobaan ke-5");
    }
    expect(typeof okRes.data.unlockToken).toBe("string");
    expect(okRes.data.unlockToken.length).toBeGreaterThan(20);
    expect(okRes.data.expiresAt).toBeGreaterThan(BASE_NOW_MS);

    // getGift dengan unlockToken valid mengembalikan konten penuh + photoUrls
    const giftRes = handleGetGift(
      { slug: "demo-sari-kunci", unlockToken: okRes.data.unlockToken },
      deps,
    );
    expect(giftRes.ok).toBe(true);
    if (giftRes.ok && !giftRes.data.locked) {
      expect(giftRes.data.locked).toBe(false);
      expect(giftRes.data.photoUrls).toEqual({
        ast_rahasia_01:
          "https://drive.google.com/thumbnail?id=1DRV_UNLOCKED_PHOTO_01&sz=w1600",
      });
      expect((giftRes.data.content.recipient as { name: string }).name).toBe(
        "Sari Rahmawati",
      );
    } else {
      throw new Error("Seharusnya gift terbuka dengan unlockToken valid");
    }

    // Percobaan ke-6 dalam jendela 15 menit ditolak RATE_LIMITED
    const rateLimited = handleUnlock(
      { slug: "demo-sari-kunci", password: "bintang25" },
      deps,
    );
    expect(rateLimited.ok).toBe(false);
    if (!rateLimited.ok) {
      expect(rateLimited.error.code).toBe("RATE_LIMITED");
    }
  });

  it("mengembalikan INTERNAL bila HMAC_SECRET belum diatur saat unlock", () => {
    const { deps } = setupLockedGift(new Error("HMAC_SECRET belum diatur."));
    const res = handleUnlock(
      { slug: "demo-sari-kunci", password: "bintang25" },
      deps,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("INTERNAL");
    }
  });

  it("menolak unlock jika password kosong atau gift tidak ber-password", () => {
    const { deps } = makeFixture({
      gifts: [
        {
          publicId: "pub_tanpa_kunci",
          orderCode: "TW-OPEN1",
          customSlug: "demo-tanpa-kunci",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIso,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        {
          orderCode: "TW-OPEN1",
          templateId: "birthday-story",
          status: "active",
          publicId: "pub_tanpa_kunci",
        },
      ],
    });

    const emptyPass = handleUnlock(
      { slug: "demo-tanpa-kunci", password: "   " },
      deps,
    );
    expect(emptyPass.ok).toBe(false);
    if (!emptyPass.ok) {
      expect(emptyPass.error.code).toBe("INVALID_INPUT");
    }

    const noPassGift = handleUnlock(
      { slug: "demo-tanpa-kunci", password: "apa" },
      deps,
    );
    expect(noPassGift.ok).toBe(false);
    if (!noPassGift.ok) {
      expect(noPassGift.error.code).toBe("INVALID_INPUT");
    }
  });

  it("KEAMANAN [MED-1]: handleUnlock memakai rate limit atomik (withLock dipanggil) dan meneruskan error SERVER_BUSY", () => {
    const { deps } = setupLockedGift();
    const withLockSpy = vi.fn((fn: () => unknown) => fn());
    deps.cache = {
      get: deps.cache.get.bind(deps.cache),
      put: deps.cache.put.bind(deps.cache),
      withLock: <T>(fn: () => T): T => withLockSpy(fn) as T,
    };

    const res = handleUnlock(
      { slug: "demo-sari-kunci", password: "bintang25" },
      deps,
    );
    expect(res.ok).toBe(true);
    expect(withLockSpy).toHaveBeenCalledTimes(1);

    withLockSpy.mockImplementationOnce(() => {
      throw new Error("SERVER_BUSY");
    });
    expect(() =>
      handleUnlock({ slug: "demo-sari-kunci", password: "bintang25" }, deps),
    ).toThrow("SERVER_BUSY");
  });
});

describe("handleView", () => {
  const futureIso = new Date(BASE_NOW_MS + 30 * 24 * 60 * 60 * 1000).toISOString();

  it("mencatat view pertama, mendupe viewerKey sama dalam 30 menit, dan mengabaikan gift non-aktif/suspended", () => {
    const { deps, repo, advanceMs } = makeFixture({
      gifts: [
        {
          publicId: "pub_aktif",
          orderCode: "TW-VIEW1",
          customSlug: "slug-view-aktif",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIso,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_susp",
          orderCode: "TW-VIEW2",
          customSlug: "slug-view-susp",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIso,
          isSuspended: true,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
        {
          publicId: "pub_exp",
          orderCode: "TW-VIEW3",
          customSlug: "slug-view-exp",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 20_000).toISOString(),
          expiresAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        { orderCode: "TW-VIEW1", templateId: "birthday-story", status: "active", publicId: "pub_aktif" },
        { orderCode: "TW-VIEW2", templateId: "birthday-story", status: "active", publicId: "pub_susp" },
        { orderCode: "TW-VIEW3", templateId: "birthday-story", status: "active", publicId: "pub_exp" },
      ],
    });

    // View pertama
    const v1 = handleView({ publicId: "pub_aktif", viewerKey: "vk_abc123" }, deps);
    expect(v1).toEqual({ ok: true, data: { counted: true } });
    expect(repo.incrementGiftViewCount).toHaveBeenCalledTimes(1);

    // Ulangi dengan viewerKey sama dalam 30 menit -> dedupe
    advanceMs(10 * 60 * 1000);
    const v2 = handleView({ publicId: "pub_aktif", viewerKey: "vk_abc123" }, deps);
    expect(v2).toEqual({ ok: true, data: { counted: false } });
    expect(repo.incrementGiftViewCount).toHaveBeenCalledTimes(1);

    // Setelah 30 menit lewat -> dihitung lagi
    advanceMs(21 * 60 * 1000);
    const v3 = handleView({ publicId: "pub_aktif", viewerKey: "vk_abc123" }, deps);
    expect(v3).toEqual({ ok: true, data: { counted: true } });
    expect(repo.incrementGiftViewCount).toHaveBeenCalledTimes(2);

    // Suspended, expired, dan not found -> diabaikan tanpa tulis ke Sheet
    for (const pid of ["pub_susp", "pub_exp", "pub_tidak_ada"]) {
      const ignored = handleView({ publicId: pid, viewerKey: "vk_lain" }, deps);
      expect(ignored).toEqual({ ok: true, data: { counted: false } });
    }
    expect(repo.incrementGiftViewCount).toHaveBeenCalledTimes(2);
  });

  it("memperbarui view_count, first_viewed_at, dan last_viewed_at secara akurat serta mengabaikan order status suspended/expired", () => {
    const activeGift: GiftRecord = {
      publicId: "pub_counter_1",
      orderCode: "TW-CNT1",
      customSlug: "slug-cnt-1",
      contentJson: makeSampleContentJson(),
      themeJson: "",
      passwordHash: "",
      passwordSalt: "",
      passwordHint: "",
      activatedAt: new Date(BASE_NOW_MS - 5_000).toISOString(),
      expiresAt: futureIso,
      isSuspended: false,
      viewCount: 0,
      firstViewedAt: "",
      lastViewedAt: "",
    };
    const suspendedOrderGift: GiftRecord = {
      ...activeGift,
      publicId: "pub_order_susp",
      orderCode: "TW-CNT2",
      customSlug: "slug-cnt-2",
    };
    const expiredOrderGift: GiftRecord = {
      ...activeGift,
      publicId: "pub_order_exp",
      orderCode: "TW-CNT3",
      customSlug: "slug-cnt-3",
    };

    const { deps, advanceMs } = makeFixture({
      gifts: [activeGift, suspendedOrderGift, expiredOrderGift],
      orders: [
        { orderCode: "TW-CNT1", templateId: "birthday-story", status: "active", publicId: "pub_counter_1" },
        { orderCode: "TW-CNT2", templateId: "birthday-story", status: "suspended", publicId: "pub_order_susp" },
        { orderCode: "TW-CNT3", templateId: "birthday-story", status: "expired", publicId: "pub_order_exp" },
      ],
    });

    const t0Iso = new Date(BASE_NOW_MS).toISOString();
    expect(
      handleView({ publicId: "pub_counter_1", viewerKey: "vk_satu" }, deps),
    ).toEqual({ ok: true, data: { counted: true } });
    expect(activeGift.viewCount).toBe(1);
    expect(activeGift.firstViewedAt).toBe(t0Iso);
    expect(activeGift.lastViewedAt).toBe(t0Iso);

    // Dedupe dalam 30 menit -> timestamp tidak berubah
    advanceMs(15 * 60 * 1000);
    expect(
      handleView({ publicId: "pub_counter_1", viewerKey: "vk_satu" }, deps),
    ).toEqual({ ok: true, data: { counted: false } });
    expect(activeGift.viewCount).toBe(1);
    expect(activeGift.firstViewedAt).toBe(t0Iso);
    expect(activeGift.lastViewedAt).toBe(t0Iso);

    // Viewer berbeda dalam 30 menit -> dihitung, firstViewedAt tetap t0, lastViewedAt diperbarui
    const t1Iso = new Date(BASE_NOW_MS + 15 * 60 * 1000).toISOString();
    expect(
      handleView({ publicId: "pub_counter_1", viewerKey: "vk_dua" }, deps),
    ).toEqual({ ok: true, data: { counted: true } });
    expect(activeGift.viewCount).toBe(2);
    expect(activeGift.firstViewedAt).toBe(t0Iso);
    expect(activeGift.lastViewedAt).toBe(t1Iso);

    // Setelah lewat 30 menit dari t0 -> vk_satu dihitung lagi
    advanceMs(16 * 60 * 1000);
    const t2Iso = new Date(BASE_NOW_MS + 31 * 60 * 1000).toISOString();
    expect(
      handleView({ publicId: "pub_counter_1", viewerKey: "vk_satu" }, deps),
    ).toEqual({ ok: true, data: { counted: true } });
    expect(activeGift.viewCount).toBe(3);
    expect(activeGift.firstViewedAt).toBe(t0Iso);
    expect(activeGift.lastViewedAt).toBe(t2Iso);

    // Order berstatus suspended atau expired tetap diabaikan
    expect(
      handleView({ publicId: "pub_order_susp", viewerKey: "vk_x" }, deps),
    ).toEqual({ ok: true, data: { counted: false } });
    expect(
      handleView({ publicId: "pub_order_exp", viewerKey: "vk_y" }, deps),
    ).toEqual({ ok: true, data: { counted: false } });
    expect(suspendedOrderGift.viewCount).toBe(0);
    expect(suspendedOrderGift.firstViewedAt).toBe("");
    expect(expiredOrderGift.viewCount).toBe(0);
    expect(expiredOrderGift.firstViewedAt).toBe("");
  });

  it("KEAMANAN [MED-1]: handleView menolak RATE_LIMITED setelah melewati VIEW_PER_GIFT_RATE_LIMIT (120) meski viewerKey berbeda-beda tanpa membaca repo", () => {
    const { deps, repo } = makeFixture({
      gifts: [
        {
          publicId: "pub_rl_gift",
          orderCode: "TW-VRL1",
          customSlug: "slug-vrl1",
          contentJson: makeSampleContentJson(),
          themeJson: "",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "",
          activatedAt: new Date(BASE_NOW_MS - 1000).toISOString(),
          expiresAt: futureIso,
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      ],
      orders: [
        {
          orderCode: "TW-VRL1",
          templateId: "birthday-story",
          status: "active",
          publicId: "pub_rl_gift",
        },
      ],
    });

    for (let i = 0; i < 120; i += 1) {
      const ok = handleView(
        { publicId: "pub_rl_gift", viewerKey: `vk_${i}` },
        deps,
      );
      expect(ok.ok).toBe(true);
    }

    vi.clearAllMocks();
    const blocked = handleView(
      { publicId: "pub_rl_gift", viewerKey: "vk_120" },
      deps,
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe("RATE_LIMITED");
    }
    expect(repo.findGiftBySlugOrPublicId).not.toHaveBeenCalled();
    expect(repo.incrementGiftViewCount).not.toHaveBeenCalled();
  });

  it("KEAMANAN [MED-1]: handleView menolak RATE_LIMITED setelah melewati VIEW_GLOBAL_RATE_LIMIT (600) lintas gift", () => {
    const { deps, repo } = makeFixture();

    for (let i = 0; i < 600; i += 1) {
      const pid = `pub_global_${Math.floor(i / 10)}`;
      const ok = handleView({ publicId: pid, viewerKey: `vk_${i}` }, deps);
      expect(ok.ok).toBe(true);
    }

    vi.clearAllMocks();
    const blocked = handleView(
      { publicId: "pub_global_baru", viewerKey: "vk_600" },
      deps,
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe("RATE_LIMITED");
    }
    expect(repo.findGiftBySlugOrPublicId).not.toHaveBeenCalled();
  });
});
