import { describe, expect, it, vi } from "vitest";
import type {
  AssetFullRecord,
  AuditEntry,
  GiftRecord,
  MusicTrackRecord,
  OrderFullRecord,
  TemplateRecord,
} from "../src/core/handlers";
import { isValidOrderCode, type RandomBytesFn } from "../src/core/codes";
import {
  handleCheckSlugAvailability,
  handleCreateOrder,
  handleDeletePhoto,
  handleGetOrder,
  handleGetPreview,
  handleSaveOrder,
  handleSubmitOrder,
  handleTrack,
  handleUploadPaymentProof,
  handleUploadPhoto,
  type OrderDriveStore,
  type OrderHandlerDeps,
  type OrderRepository,
  type TurnstileVerifier,
} from "../src/core/order-handlers";
import type { CacheStore } from "../src/core/ratelimit";
import {
  createAdminSignature,
  hashGiftPassword,
  hashManageToken,
  verifyManageToken,
} from "../src/core/tokens";

const TEST_SECRET = "rahasia-uji-temu-waktu-fase-2-min-32-char";
const TEST_ADMIN_SECRET = "rahasia-admin-temu-waktu-fase-3-min-32-char";
const BASE_NOW_MS = 1_795_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const B64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeBase64(bytes: readonly number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    out += B64_ALPHABET[(b0 >> 2) & 0x3f];
    out += B64_ALPHABET[((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0f)];
    out += has1 ? B64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 >> 6) & 0x03)] : "=";
    out += has2 ? B64_ALPHABET[b2 & 0x3f] : "=";
  }
  return out;
}

function asciiBytes(text: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    out.push(text.charCodeAt(i) & 0xff);
  }
  return out;
}

function createDeterministicRandomBytes(seed = 0x13579bdf): RandomBytesFn {
  let state = seed >>> 0;
  return (length: number): Uint8Array => {
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      out[i] = (state >>> 24) & 0xff;
    }
    return out;
  };
}

const VALID_JPEG_BASE64 = encodeBase64([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const VALID_PNG_BASE64 = encodeBase64([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const VALID_WEBP_BASE64 = encodeBase64([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
  0x50, 0x38, 0x20,
]);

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

function makeCompleteContent(overrides?: Record<string, unknown>): Record<string, unknown> {
  return {
    meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
    recipient: { name: "Dina Kartika", nickname: "Dina" },
    sender: { name: "Raka Mahendra" },
    music: { mode: "library", trackId: "trk_pagi_hangat" },
    photos: [],
    scenes: {
      intro: { lines: ["Hai Dina,", "Selamat ulang tahun!"] },
      quiz: {
        enabled: true,
        questions: [
          {
            q: "Kedai teh favorit kita?",
            options: ["Kedai Timur", "Kedai Barat"],
            correctIndex: 0,
          },
        ],
      },
      letter: {
        enabled: true,
        paragraphs: ["Semoga tahun ini selalu membawa ketenangan dan kabar baik."],
        signature: "Dari Raka",
      },
      finale: {
        headline: "Selamat Bertambah Usia",
        polaroidPhotoIndex: 0,
        polaroidCaption: "Hari yang hangat",
      },
    },
    ...overrides,
  };
}

function makeDemoRows(): { orders: OrderFullRecord[]; gifts: GiftRecord[] } {
  const iso = new Date(BASE_NOW_MS).toISOString();
  const expIso = new Date(BASE_NOW_MS + 365 * DAY_MS).toISOString();
  return {
    orders: [
      {
        orderCode: "TW-DEMO0001",
        templateId: "birthday-story",
        status: "active",
        publicId: "demo-sari-bimo",
        manageTokenHash: "",
        buyerName: "Pembuat Demo",
        buyerWhatsapp: "",
        priceIdr: 0,
        paymentProofFileId: "",
        paidAt: iso,
        reviewedAt: iso,
        rejectReason: "",
        acceptedTermsAt: iso,
        draftExpiresAt: "",
        createdAt: iso,
        updatedAt: iso,
        driveFolderId: "",
        adminPreviewLink: "",
      },
      {
        orderCode: "TW-DEMO0002",
        templateId: "birthday-story",
        status: "active",
        publicId: "demo-sari-kunci",
        manageTokenHash: "",
        buyerName: "Pembuat Demo",
        buyerWhatsapp: "",
        priceIdr: 0,
        paymentProofFileId: "",
        paidAt: iso,
        reviewedAt: iso,
        rejectReason: "",
        acceptedTermsAt: iso,
        draftExpiresAt: "",
        createdAt: iso,
        updatedAt: iso,
        driveFolderId: "",
        adminPreviewLink: "",
      },
    ],
    gifts: [
      {
        publicId: "demo-sari-bimo",
        orderCode: "TW-DEMO0001",
        customSlug: "demo-sari-bimo",
        contentJson: JSON.stringify(makeCompleteContent()),
        themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
        passwordHash: "",
        passwordSalt: "",
        passwordHint: "",
        activatedAt: iso,
        expiresAt: expIso,
        isSuspended: false,
        viewCount: 0,
        firstViewedAt: "",
        lastViewedAt: "",
      },
      {
        publicId: "demo-sari-kunci",
        orderCode: "TW-DEMO0002",
        customSlug: "demo-sari-kunci",
        contentJson: JSON.stringify(makeCompleteContent()),
        themeJson: JSON.stringify({ presetId: "midnight-gold", motion: "cinematic" }),
        passwordHash: hashGiftPassword(TEST_SECRET, "salt_demo_kunci", "bintang25"),
        passwordSalt: "salt_demo_kunci",
        passwordHint: "Demo bintang25",
        activatedAt: iso,
        expiresAt: expIso,
        isSuspended: false,
        viewCount: 0,
        firstViewedAt: "",
        lastViewedAt: "",
      },
    ],
  };
}

function makeOrderFixture(opts?: {
  orders?: OrderFullRecord[];
  gifts?: GiftRecord[];
  assets?: AssetFullRecord[];
  musicTracks?: MusicTrackRecord[];
  templates?: TemplateRecord[];
  settings?: Record<string, string>;
  hmacSecret?: string | Error;
  adminSecret?: string | Error | null;
  siteBaseUrl?: string;
  turnstile?: TurnstileVerifier;
  randomBytes?: (length: number) => Uint8Array;
  initialNowMs?: number;
  includeDemos?: boolean;
}) {
  let nowMs = opts?.initialNowMs ?? BASE_NOW_MS;
  const cache = new MemoryCacheStore(() => nowMs);
  const demo = opts?.includeDemos !== false ? makeDemoRows() : { orders: [], gifts: [] };

  const orders: OrderFullRecord[] = [...demo.orders, ...(opts?.orders ?? [])];
  const gifts: GiftRecord[] = [...demo.gifts, ...(opts?.gifts ?? [])];
  const assets: AssetFullRecord[] = [...(opts?.assets ?? [])];
  const audits: AuditEntry[] = [];
  const templates: TemplateRecord[] = opts?.templates ?? [
    {
      id: "birthday-story",
      name: "Birthday Story",
      description: "Kejutan ulang tahun bertahap.",
      schemaVersion: 1,
      isActive: true,
      sortOrder: 1,
    },
  ];
  const musicTracks: MusicTrackRecord[] = opts?.musicTracks ?? [
    {
      trackId: "trk_pagi_hangat",
      title: "Pagi Hangat",
      artist: "Studio Fiktif",
      licenseSource: "CC0",
      licenseUrl: "https://example.test/cc0",
      filePath: "/music/pagi-hangat.mp3",
      mood: "hangat",
      durationSec: 120,
      isActive: true,
    },
    {
      trackId: "trk_nonaktif",
      title: "Lagu Lama",
      artist: "Studio Fiktif",
      licenseSource: "CC0",
      licenseUrl: "https://example.test/cc0",
      filePath: "/music/lagu-lama.mp3",
      mood: "tenang",
      durationSec: 90,
      isActive: false,
    },
  ];
  const settings: Record<string, string> = opts?.settings ?? {
    price_idr: "35000",
    admin_wa: "6281234567890",
    qris_url: "https://example.test/qris.png",
    pay_instructions: "Transfer sesuai nominal.",
    terms_version: "2026-10-v1",
    active_days: "365",
    draft_days: "7",
    grace_days: "30",
  };

  let driveSeq = 0;

  const drive: OrderDriveStore = {
    saveOrderPhoto: vi.fn((input) => {
      driveSeq += 1;
      return {
        driveFileId: `drv_photo_${driveSeq}`,
        folderId: input.existingFolderId || `drv_folder_${input.orderCode}`,
      };
    }),
    savePaymentProof: vi.fn((_input) => {
      driveSeq += 1;
      return {
        driveFileId: `drv_proof_${driveSeq}`,
      };
    }),
    removeFilePermanently: vi.fn((_driveFileId) => {}),
  };

  const repo: OrderRepository = {
    readSettingsMap: vi.fn(() => ({ ...settings })),
    listActiveTemplates: vi.fn(() => templates.filter((t) => t.isActive)),
    listActiveMusicTracks: vi.fn(() => musicTracks.filter((m) => m.isActive)),
    findGiftBySlugOrPublicId: vi.fn((slugOrPid: string) => {
      const target = slugOrPid.trim();
      if (!target) {
        return null;
      }
      return (
        gifts.find(
          (g) => g.publicId.length > 0 && (g.publicId === target || g.customSlug === target),
        ) ?? null
      );
    }),
    findOrderByCode: vi.fn(
      (orderCode: string) => orders.find((o) => o.orderCode === orderCode) ?? null,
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
    createOrderWithGift: vi.fn(({ order, gift }) => {
      orders.push({ ...order });
      gifts.push({ ...gift });
    }),
    findGiftByOrderCode: vi.fn(
      (orderCode: string) => gifts.find((g) => g.orderCode === orderCode) ?? null,
    ),
    findGiftByCustomSlug: vi.fn((slug: string) => {
      const target = slug.trim().toLowerCase();
      if (!target) {
        return null;
      }
      return (
        gifts.find((g) => {
          const owner = orders.find((o) => o.orderCode === g.orderCode);
          if (owner?.status === "deleted") {
            return false;
          }
          return (
            g.customSlug.trim().toLowerCase() === target ||
            g.publicId.trim().toLowerCase() === target
          );
        }) ?? null
      );
    }),
    updateOrderAndGift: vi.fn(({ orderCode, orderPatch, giftPatch }) => {
      const targetOrder = orders.find((o) => o.orderCode === orderCode);
      if (targetOrder && orderPatch) {
        Object.assign(targetOrder, orderPatch);
      }
      const targetGift = gifts.find((g) => g.orderCode === orderCode);
      if (targetGift && giftPatch) {
        Object.assign(targetGift, giftPatch);
      }
    }),
    addAssetRecord: vi.fn((asset) => {
      assets.push({ ...asset });
    }),
    findAssetById: vi.fn(
      (assetId: string) => assets.find((a) => a.assetId === assetId) ?? null,
    ),
    deleteAssetRecord: vi.fn((assetId: string) => {
      const idx = assets.findIndex((a) => a.assetId === assetId);
      if (idx === -1) {
        return false;
      }
      assets.splice(idx, 1);
      return true;
    }),
    setOrderDriveFolderId: vi.fn((orderCode, driveFolderId, updatedAt) => {
      const targetOrder = orders.find((o) => o.orderCode === orderCode);
      if (targetOrder) {
        targetOrder.driveFolderId = driveFolderId;
        targetOrder.updatedAt = updatedAt;
      }
    }),
    recordPaymentProofAndSubmitReview: vi.fn((input) => {
      assets.push({ ...input.asset });
      const targetOrder = orders.find((o) => o.orderCode === input.orderCode);
      if (targetOrder) {
        targetOrder.status = "in_review";
        targetOrder.paymentProofFileId = input.paymentProofFileId;
        targetOrder.paidAt = input.paidAt;
        targetOrder.updatedAt = input.updatedAt;
        if (input.adminPreviewLink !== undefined && input.adminPreviewLink.length > 0) {
          targetOrder.adminPreviewLink = input.adminPreviewLink;
        }
      }
    }),
    appendAuditEntry: vi.fn((entry) => {
      audits.push({ ...entry });
    }),
  };

  const deps: OrderHandlerDeps = {
    repo,
    drive,
    cache,
    getHmacSecret: () => {
      if (opts?.hmacSecret instanceof Error) {
        throw opts.hmacSecret;
      }
      return opts?.hmacSecret ?? TEST_SECRET;
    },
    ...(opts?.adminSecret !== undefined && opts.adminSecret !== null
      ? {
          getAdminSecret: () => {
            if (opts.adminSecret instanceof Error) {
              throw opts.adminSecret;
            }
            return opts.adminSecret as string;
          },
        }
      : {}),
    ...(opts?.siteBaseUrl !== undefined ? { siteBaseUrl: opts.siteBaseUrl } : {}),
    randomBytes: opts?.randomBytes ?? createDeterministicRandomBytes(),
    turnstile: opts?.turnstile,
    nowMs: () => nowMs,
  };

  return {
    deps,
    repo,
    drive,
    orders,
    gifts,
    assets,
    audits,
    advanceMs(deltaMs: number) {
      nowMs += deltaMs;
    },
  };
}

function createOrderForTest(
  fixture: ReturnType<typeof makeOrderFixture>,
  overrides?: Record<string, unknown>,
) {
  const res = handleCreateOrder(
    { templateId: "birthday-story", ...overrides },
    fixture.deps,
  );
  if (!res.ok) {
    throw new Error(`Setup createOrder gagal: ${res.error.code} ${res.error.message}`);
  }
  return res.data;
}

describe("handleCreateOrder", () => {
  it("membuat order draft + gift kosong, menyimpan manageTokenHash (bukan token mentah), dan menghitung draftExpiresAt dari Settings.draft_days", () => {
    const fixture = makeOrderFixture({
      settings: {
        price_idr: "45000",
        draft_days: "14",
      },
    });

    const res = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
    expect(res.ok).toBe(true);
    if (!res.ok) {
      return;
    }

    expect(isValidOrderCode(res.data.orderCode)).toBe(true);
    expect(res.data.manageToken.length).toBeGreaterThanOrEqual(40);
    expect(res.data.templateId).toBe("birthday-story");
    expect(res.data.status).toBe("draft");
    expect(res.data.priceIdr).toBe(45000);
    expect(res.data.draftExpiresAt).toBe(
      new Date(BASE_NOW_MS + 14 * DAY_MS).toISOString(),
    );

    const savedOrder = fixture.orders.find((o) => o.orderCode === res.data.orderCode);
    const savedGift = fixture.gifts.find((g) => g.orderCode === res.data.orderCode);
    expect(savedOrder).toBeDefined();
    expect(savedGift).toBeDefined();
    expect(savedOrder?.publicId).toBe("");
    expect(savedGift?.publicId).toBe("");
    expect(savedOrder?.manageTokenHash).toBe(
      hashManageToken(TEST_SECRET, res.data.manageToken),
    );
    expect(savedOrder?.manageTokenHash).not.toBe(res.data.manageToken);
    expect(
      verifyManageToken(TEST_SECRET, res.data.manageToken, savedOrder!.manageTokenHash),
    ).toBe(true);
    expect(JSON.parse(savedGift!.themeJson)).toEqual({
      presetId: "rose",
      motion: "calm",
    });
  });

  it("memakai default draft_days = 7 bila Settings.draft_days kosong atau tidak valid", () => {
    const fixture = makeOrderFixture({
      settings: { price_idr: "35000", draft_days: "bukan-angka" },
    });

    const res = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.draftExpiresAt).toBe(
        new Date(BASE_NOW_MS + 7 * DAY_MS).toISOString(),
      );
    }
  });

  it("menolak honeypot yang terisi tanpa menulis ke repository atau menghabiskan rate limit", () => {
    const fixture = makeOrderFixture();

    const res1 = handleCreateOrder(
      { templateId: "birthday-story", honeypot: "https://spam.invalid" },
      fixture.deps,
    );
    const res2 = handleCreateOrder(
      { templateId: "birthday-story", website: "bot-field" },
      fixture.deps,
    );
    const res3 = handleCreateOrder(
      {
        templateId: "birthday-story",
        honeypot: "",
        website: "https://spam.invalid",
      },
      fixture.deps,
    );

    expect(res1.ok).toBe(false);
    expect(res2.ok).toBe(false);
    expect(res3.ok).toBe(false);
    if (!res1.ok) {
      expect(res1.error.code).toBe("INVALID_INPUT");
    }
    if (!res3.ok) {
      expect(res3.error.code).toBe("INVALID_INPUT");
    }
    expect(fixture.repo.createOrderWithGift).not.toHaveBeenCalled();
  });

  it("menghormati Turnstile opsional: lolos saat tidak dikonfigurasi dan menolak saat verifikasi gagal", () => {
    const failVerifier: TurnstileVerifier = {
      verify: vi.fn(() => ({ ok: false, error: "Token Turnstile tidak valid." })),
    };
    const failFixture = makeOrderFixture({ turnstile: failVerifier });
    const failRes = handleCreateOrder(
      { templateId: "birthday-story", turnstileToken: "bad-token" },
      failFixture.deps,
    );
    expect(failRes.ok).toBe(false);
    if (!failRes.ok) {
      expect(failRes.error.code).toBe("FORBIDDEN");
    }
    expect(failFixture.repo.createOrderWithGift).not.toHaveBeenCalled();

    const okVerifier: TurnstileVerifier = {
      verify: vi.fn((token) =>
        token === "valid-token" ? { ok: true } : { ok: false },
      ),
    };
    const okFixture = makeOrderFixture({ turnstile: okVerifier });
    const okRes = handleCreateOrder(
      { templateId: "birthday-story", turnstileToken: "valid-token" },
      okFixture.deps,
    );
    expect(okRes.ok).toBe(true);
  });

  it("menolak templateId yang tidak dapat dipesan (sukses, unknown, kosong)", () => {
    const fixture = makeOrderFixture();

    for (const badId of ["sukses", "unknown", "", 123]) {
      const res = handleCreateOrder({ templateId: badId }, fixture.deps);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_INPUT");
      }
    }
    expect(fixture.repo.createOrderWithGift).not.toHaveBeenCalled();
  });

  it("menegakkan rate limit createOrder 20 per jam global", () => {
    const fixture = makeOrderFixture();

    for (let i = 0; i < 20; i += 1) {
      const ok = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
      expect(ok.ok).toBe(true);
    }

    const limited = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.error.code).toBe("RATE_LIMITED");
    }

    fixture.advanceMs(60 * 60 * 1000 + 1);
    const afterWindow = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
    expect(afterWindow.ok).toBe(true);
  });

  it("mengulang pembangkitan orderCode bila terjadi tabrakan dengan baris Orders yang sudah ada", () => {
    let callCount = 0;
    const fallbackRandom = createDeterministicRandomBytes(0x9e3779b9);
    const fixture = makeOrderFixture({
      randomBytes: (len) => {
        callCount += 1;
        if (callCount === 1) {
          return new Uint8Array(len).fill(0);
        }
        return fallbackRandom(len);
      },
    });
    const collidingCode = "TW-22222222";
    fixture.orders.push({
      orderCode: collidingCode,
      templateId: "birthday-story",
      status: "draft",
      publicId: "",
      manageTokenHash: "hash",
      buyerName: "",
      buyerWhatsapp: "",
      priceIdr: 35000,
      paymentProofFileId: "",
      paidAt: "",
      reviewedAt: "",
      rejectReason: "",
      acceptedTermsAt: "",
      draftExpiresAt: "",
      createdAt: "",
      updatedAt: "",
      driveFolderId: "",
      adminPreviewLink: "",
    });

    const res = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.orderCode).not.toBe(collidingCode);
      expect(isValidOrderCode(res.data.orderCode)).toBe(true);
    }
  });
});

describe("handleGetOrder", () => {
  it("mengembalikan detail order & gift untuk token valid tanpa membocorkan field rahasia", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);
    const order = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    order.paymentProofFileId = "drv_secret_proof_id";
    order.adminPreviewLink = "https://example.test/preview/secret?a=sig";

    fixture.assets.push({
      assetId: "ast_foto_01",
      orderCode: created.orderCode,
      kind: "photo",
      driveFileId: "drv_foto_public_01",
      mime: "image/jpeg",
      sizeBytes: 12345,
      createdAt: new Date(BASE_NOW_MS).toISOString(),
    });

    const res = handleGetOrder(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );

    expect(res.ok).toBe(true);
    if (!res.ok) {
      return;
    }

    expect(res.data.orderCode).toBe(created.orderCode);
    expect(res.data.canEdit).toBe(true);
    expect(res.data.hasPaymentProof).toBe(true);
    expect(res.data.photos).toHaveLength(1);
    expect(res.data.photoUrls["ast_foto_01"]).toContain("drv_foto_public_01");

    const serialized = JSON.stringify(res.data);
    expect(serialized).not.toContain("manageTokenHash");
    expect(serialized).not.toContain(order.manageTokenHash);
    expect(serialized).not.toContain("passwordHash");
    expect(serialized).not.toContain("passwordSalt");
    expect(serialized).not.toContain("paymentProofFileId");
    expect(serialized).not.toContain("drv_secret_proof_id");
    expect(serialized).not.toContain("adminPreviewLink");
  });

  it("menolak token salah (FORBIDDEN), kode demo TW-DEMO0001/TW-DEMO0002, draf expired (EXPIRED), dan deleted (NOT_FOUND)", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const wrongToken = handleGetOrder(
      { orderCode: created.orderCode, token: "token-palsu" },
      fixture.deps,
    );
    expect(wrongToken.ok).toBe(false);
    if (!wrongToken.ok) {
      expect(wrongToken.error.code).toBe("FORBIDDEN");
    }

    const demo1 = handleGetOrder(
      { orderCode: "TW-DEMO0001", token: "apa-saja" },
      fixture.deps,
    );
    const demo2 = handleGetOrder(
      { orderCode: "TW-DEMO0002", token: "apa-saja" },
      fixture.deps,
    );
    expect(demo1.ok).toBe(false);
    expect(demo2.ok).toBe(false);
    if (!demo1.ok) {
      expect(demo1.error.code).toBe("INVALID_INPUT");
    }

    fixture.advanceMs(8 * DAY_MS);
    const expiredRes = handleGetOrder(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(expiredRes.ok).toBe(false);
    if (!expiredRes.ok) {
      expect(expiredRes.error.code).toBe("EXPIRED");
    }

    const order = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    order.status = "deleted";
    const deletedRes = handleGetOrder(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(deletedRes.ok).toBe(false);
    if (!deletedRes.ok) {
      expect(deletedRes.error.code).toBe("NOT_FOUND");
    }
  });
});

describe("handleSaveOrder", () => {
  it("menyimpan draf parsial, mempertahankan password lama bila tidak dikirim, dan menghapus password dengan clearPassword: true", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const firstSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        buyerName: "Raka Mahendra",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "ocean", motion: "playful" },
        password: "rahasia-kecil",
        passwordHint: "Kata kunci kita",
        content: {
          recipient: { name: "Dina", nickname: "Din" },
          sender: { name: "Raka" },
        },
      },
      fixture.deps,
    );
    expect(firstSave.ok).toBe(true);

    const giftAfterFirst = fixture.gifts.find((g) => g.orderCode === created.orderCode)!;
    const oldHash = giftAfterFirst.passwordHash;
    const oldSalt = giftAfterFirst.passwordSalt;
    expect(oldHash.length).toBeGreaterThan(0);
    expect(oldSalt.length).toBeGreaterThan(0);

    // Simpan parsial hanya mengubah sender & customSlug -> password lama & recipient tetap terjaga
    const secondSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        customSlug: "dina-ultah-1234",
        content: {
          sender: { name: "Raka M" },
        },
      },
      fixture.deps,
    );
    expect(secondSave.ok).toBe(true);

    const giftAfterSecond = fixture.gifts.find((g) => g.orderCode === created.orderCode)!;
    expect(giftAfterSecond.passwordHash).toBe(oldHash);
    expect(giftAfterSecond.passwordSalt).toBe(oldSalt);
    expect(giftAfterSecond.customSlug).toBe("dina-ultah-1234");
    const contentAfterSecond = JSON.parse(giftAfterSecond.contentJson);
    expect(contentAfterSecond.recipient.name).toBe("Dina");
    expect(contentAfterSecond.sender.name).toBe("Raka M");

    // Simpan ulang slug milik sendiri tetap diizinkan
    const selfSlugSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        customSlug: "dina-ultah-1234",
      },
      fixture.deps,
    );
    expect(selfSlugSave.ok).toBe(true);

    // Hapus password dengan clearPassword: true
    const clearPwSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        clearPassword: true,
      },
      fixture.deps,
    );
    expect(clearPwSave.ok).toBe(true);
    const giftAfterClear = fixture.gifts.find((g) => g.orderCode === created.orderCode)!;
    expect(giftAfterClear.passwordHash).toBe("");
    expect(giftAfterClear.passwordSalt).toBe("");
    expect(giftAfterClear.passwordHint).toBe("");
  });

  it("mengizinkan mengosongkan customSlug ('' atau spasi) tanpa bentrok dengan order lain yang juga kosong", () => {
    const fixture = makeOrderFixture();
    const order1 = createOrderForTest(fixture);
    const order2 = createOrderForTest(fixture);

    // Kedua order awalnya punya customSlug === ""
    expect(
      handleSaveOrder(
        {
          orderCode: order1.orderCode,
          token: order1.manageToken,
          customSlug: "dina-ultah-9876",
        },
        fixture.deps,
      ).ok,
    ).toBe(true);

    // Hapus slug order1 menjadi "" (dan spasi saja pada order2)
    const cleared1 = handleSaveOrder(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        customSlug: "",
      },
      fixture.deps,
    );
    const cleared2 = handleSaveOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        customSlug: "   ",
      },
      fixture.deps,
    );

    expect(cleared1.ok).toBe(true);
    expect(cleared2.ok).toBe(true);
    expect(
      fixture.gifts.find((g) => g.orderCode === order1.orderCode)?.customSlug,
    ).toBe("");
    expect(
      fixture.gifts.find((g) => g.orderCode === order2.orderCode)?.customSlug,
    ).toBe("");
  });

  it("menolak customSlug yang bentrok dengan order lain maupun slug/publicId demo (demo-sari-bimo, demo-sari-kunci)", () => {
    const fixture = makeOrderFixture();
    const order1 = createOrderForTest(fixture);
    const order2 = createOrderForTest(fixture);

    handleSaveOrder(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        customSlug: "dina-kejutan-25",
      },
      fixture.deps,
    );

    const collideOrder1 = handleSaveOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        customSlug: "dina-kejutan-25",
      },
      fixture.deps,
    );
    const collideDemo1 = handleSaveOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        customSlug: "demo-sari-bimo",
      },
      fixture.deps,
    );
    const collideDemo2 = handleSaveOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        customSlug: "demo-sari-kunci",
      },
      fixture.deps,
    );

    for (const r of [collideOrder1, collideDemo1, collideDemo2]) {
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.code).toBe("INVALID_INPUT");
      }
    }
  });

  it("menolak assetId asing, embedUrl terlarang, dan edit saat status in_review/active", () => {
    const fixture = makeOrderFixture();
    const order1 = createOrderForTest(fixture);
    const order2 = createOrderForTest(fixture);

    fixture.assets.push({
      assetId: "ast_milik_order1",
      orderCode: order1.orderCode,
      kind: "photo",
      driveFileId: "drv_1",
      mime: "image/jpeg",
      sizeBytes: 100,
      createdAt: new Date(BASE_NOW_MS).toISOString(),
    });

    const foreignAssetRes = handleSaveOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        content: {
          photos: [{ assetId: "ast_milik_order1", caption: "Mencuri foto" }],
        },
      },
      fixture.deps,
    );
    expect(foreignAssetRes.ok).toBe(false);
    if (!foreignAssetRes.ok) {
      expect(foreignAssetRes.error.code).toBe("INVALID_INPUT");
    }

    const orderObj = fixture.orders.find((o) => o.orderCode === order2.orderCode)!;
    orderObj.status = "in_review";
    const inReviewEdit = handleSaveOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        buyerName: "Coba Ubah",
      },
      fixture.deps,
    );
    expect(inReviewEdit.ok).toBe(false);
    if (!inReviewEdit.ok) {
      expect(inReviewEdit.error.code).toBe("FORBIDDEN");
    }
  });

  it("ketika status sudah awaiting_payment, menolak edit parsial yang mengosongkan konten, kontak, tema, atau trackId", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    // Isi lengkap & submit -> awaiting_payment
    const submitRes = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka Mahendra",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );
    expect(submitRes.ok).toBe(true);

    // Upaya mengosongkan recipient.name
    const emptyRecipient = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        content: { recipient: { name: "", nickname: "" } },
      },
      fixture.deps,
    );
    // Upaya mengosongkan buyerName
    const emptyBuyer = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        buyerName: "",
      },
      fixture.deps,
    );
    // Upaya mengganti trackId menjadi lagu nonaktif
    const inactiveMusic = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        content: { music: { mode: "library", trackId: "trk_nonaktif" } },
      },
      fixture.deps,
    );

    for (const r of [emptyRecipient, emptyBuyer, inactiveMusic]) {
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.code).toBe("INVALID_INPUT");
      }
    }

    // Pastikan data lama tidak tertimpa
    const storedGift = fixture.gifts.find((g) => g.orderCode === created.orderCode)!;
    const storedContent = JSON.parse(storedGift.contentJson);
    expect(storedContent.recipient.name).toBe("Dina Kartika");

    // Edit yang tetap valid penuh tetap diizinkan
    const validUpdate = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        content: { recipient: { name: "Dina Putri", nickname: "Dina" } },
      },
      fixture.deps,
    );
    expect(validUpdate.ok).toBe(true);
  });
});

describe("handleSubmitOrder", () => {
  it("melakukan transisi draft -> awaiting_payment dan rejected -> awaiting_payment serta mencatat acceptedTermsAt", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    // Gagal bila acceptedTerms !== true
    const noTerms = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: false,
        buyerName: "Raka Mahendra",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );
    expect(noTerms.ok).toBe(false);
    if (!noTerms.ok) {
      expect(noTerms.error.code).toBe("INVALID_INPUT");
    }

    // Sukses submit dari draft
    const submitted = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka Mahendra",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "sage", motion: "calm" },
        content: makeCompleteContent(),
        customSlug: "",
      },
      fixture.deps,
    );
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) {
      return;
    }
    expect(submitted.data.status).toBe("awaiting_payment");
    expect(submitted.data.acceptedTermsAt).toBe(new Date(BASE_NOW_MS).toISOString());

    const orderRow = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    expect(orderRow.buyerWhatsapp).toBe("6281234567890");

    // Submit ulang saat sudah awaiting_payment -> ditolak (transisi ilegal)
    const resubmitAwaiting = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
      },
      fixture.deps,
    );
    expect(resubmitAwaiting.ok).toBe(false);
    if (!resubmitAwaiting.ok) {
      expect(resubmitAwaiting.error.code).toBe("FORBIDDEN");
    }

    // Simulasikan ditolak admin -> lalu pembeli submit ulang dari rejected
    orderRow.status = "rejected";
    orderRow.rejectReason = "Foto kurang jelas";
    fixture.advanceMs(2000);
    const resubmitRejected = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
      },
      fixture.deps,
    );
    expect(resubmitRejected.ok).toBe(true);
    expect(orderRow.status).toBe("awaiting_payment");
    expect(orderRow.rejectReason).toBe("");
  });
});

describe("handleUploadPhoto & handleDeletePhoto", () => {
  it("mengunggah foto valid, menyimpan driveFolderId, dan menegakkan kuota maks 12 foto + rate limit 40/jam", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    // Upload foto pertama (JPEG)
    const first = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "../../liburan.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }
    expect(first.data.asset.kind).toBe("photo");
    expect(first.data.asset.mime).toBe("image/jpeg");
    expect(first.data.photoUrl).toContain("https://drive.google.com/thumbnail?id=");
    expect(JSON.stringify(first.data)).not.toContain("driveFileId");

    // Tambah 11 foto lagi (total 12)
    for (let i = 0; i < 11; i += 1) {
      const r = handleUploadPhoto(
        {
          orderCode: created.orderCode,
          token: created.manageToken,
          filename: `foto-${i}.png`,
          mime: "image/png",
          dataBase64: VALID_PNG_BASE64,
        },
        fixture.deps,
      );
      expect(r.ok).toBe(true);
    }

    // Foto ke-13 ditolak karena kuota 12
    const thirteenth = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "ke-13.webp",
        mime: "image/webp",
        dataBase64: VALID_WEBP_BASE64,
      },
      fixture.deps,
    );
    expect(thirteenth.ok).toBe(false);
    if (!thirteenth.ok) {
      expect(thirteenth.error.code).toBe("INVALID_INPUT");
    }
  });

  it("menolak magic bytes palsu dan MIME tidak valid pada unggahan foto", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const fakeMagic = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "palsu.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(fakeMagic.ok).toBe(false);
    if (!fakeMagic.ok) {
      expect(fakeMagic.error.code).toBe("INVALID_INPUT");
    }

    const svgPayload = encodeBase64(
      asciiBytes("<svg xmlns='http://www.w3.org/2000/svg'/>"),
    );
    const svgRes = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "xss.svg",
        mime: "image/svg+xml",
        dataBase64: svgPayload,
      },
      fixture.deps,
    );
    expect(svgRes.ok).toBe(false);
    expect(fixture.drive.saveOrderPhoto).not.toHaveBeenCalled();
  });

  it("menegakkan rate limit uploadPhoto 40 per jam per order tanpa mengizinkan token salah menghabiskan kuota", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    // Permintaan bertoken salah ditolak sebelum menyentuh kuota rate limit order
    const unauth = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: "token-salah",
        filename: "hacker.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) {
      expect(unauth.error.code).toBe("FORBIDDEN");
    }

    // Uji rate limit 40/jam dengan upload + hapus berulang agar kuota 12 tidak menghalangi
    for (let i = 0; i < 40; i += 1) {
      const up = handleUploadPhoto(
        {
          orderCode: created.orderCode,
          token: created.manageToken,
          filename: `u-${i}.jpg`,
          mime: "image/jpeg",
          dataBase64: VALID_JPEG_BASE64,
        },
        fixture.deps,
      );
      expect(up.ok).toBe(true);
      if (up.ok) {
        handleDeletePhoto(
          {
            orderCode: created.orderCode,
            token: created.manageToken,
            assetId: up.data.asset.assetId,
          },
          fixture.deps,
        );
      }
    }

    const overLimit = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "u-41.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(overLimit.ok).toBe(false);
    if (!overLimit.ok) {
      expect(overLimit.error.code).toBe("RATE_LIMITED");
    }
  });

  it("deletePhoto menolak menghapus aset order lain (NOT_FOUND) dan membersihkan referensi foto serta polaroidPhotoIndex", () => {
    const fixture = makeOrderFixture();
    const order1 = createOrderForTest(fixture);
    const order2 = createOrderForTest(fixture);

    const p1 = handleUploadPhoto(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        filename: "a.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    const p2 = handleUploadPhoto(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        filename: "b.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    if (!p1.ok || !p2.ok) {
      throw new Error("Upload gagal pada setup tes deletePhoto.");
    }

    // Simpan 2 foto ke content dengan polaroidPhotoIndex menunjuk foto ke-2 (index 1)
    handleSaveOrder(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        content: makeCompleteContent({
          photos: [
            { assetId: p1.data.asset.assetId, caption: "Foto 1" },
            { assetId: p2.data.asset.assetId, caption: "Foto 2" },
          ],
          scenes: {
            intro: { lines: ["Hai"] },
            quiz: { enabled: false, questions: [] },
            letter: { enabled: false, paragraphs: [], signature: "" },
            finale: {
              headline: "Selesai",
              polaroidPhotoIndex: 1,
              polaroidCaption: "Polaroid",
            },
          },
        }),
      },
      fixture.deps,
    );

    // Order2 mencoba hapus foto milik Order1 -> NOT_FOUND
    const foreignDelete = handleDeletePhoto(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        assetId: p1.data.asset.assetId,
      },
      fixture.deps,
    );
    expect(foreignDelete.ok).toBe(false);
    if (!foreignDelete.ok) {
      expect(foreignDelete.error.code).toBe("NOT_FOUND");
    }

    // Order1 hapus foto ke-2 -> terhapus dari Drive, Assets, content.photos, dan polaroidPhotoIndex diklamp ke 0
    const validDelete = handleDeletePhoto(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        assetId: p2.data.asset.assetId,
      },
      fixture.deps,
    );
    expect(validDelete.ok).toBe(true);
    expect(fixture.drive.removeFilePermanently).toHaveBeenCalledTimes(1);
    expect(fixture.assets.find((a) => a.assetId === p2.data.asset.assetId)).toBeUndefined();

    const updatedGift = fixture.gifts.find((g) => g.orderCode === order1.orderCode)!;
    const updatedContent = JSON.parse(updatedGift.contentJson);
    expect(updatedContent.photos).toHaveLength(1);
    expect(updatedContent.photos[0].assetId).toBe(p1.data.asset.assetId);
    expect(updatedContent.scenes.finale.polaroidPhotoIndex).toBe(0);
  });

  it("deletePhoto pada birthday-story menggeser polaroidPhotoIndex ketika foto sebelum indeks polaroid dihapus", () => {
    const fixture = makeOrderFixture();
    const order = createOrderForTest(fixture);

    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const up = handleUploadPhoto(
        {
          orderCode: order.orderCode,
          token: order.manageToken,
          filename: `b-${i}.jpg`,
          mime: "image/jpeg",
          dataBase64: VALID_JPEG_BASE64,
        },
        fixture.deps,
      );
      if (!up.ok) throw new Error("Upload gagal");
      ids.push(up.data.asset.assetId);
    }

    handleSaveOrder(
      {
        orderCode: order.orderCode,
        token: order.manageToken,
        content: makeCompleteContent({
          photos: ids.map((assetId, i) => ({ assetId, caption: `F${i}` })),
          scenes: {
            intro: { lines: ["Hai"] },
            quiz: { enabled: false, questions: [] },
            letter: { enabled: false, paragraphs: [], signature: "" },
            finale: {
              headline: "Selesai",
              polaroidPhotoIndex: 2,
              polaroidCaption: "Polaroid",
            },
          },
        }),
      },
      fixture.deps,
    );

    const delFirst = handleDeletePhoto(
      {
        orderCode: order.orderCode,
        token: order.manageToken,
        assetId: ids[0],
      },
      fixture.deps,
    );
    expect(delFirst.ok).toBe(true);

    const updatedGift = fixture.gifts.find((g) => g.orderCode === order.orderCode)!;
    const updatedContent = JSON.parse(updatedGift.contentJson);
    expect(updatedContent.photos.map((p: { assetId: string }) => p.assetId)).toEqual([
      ids[1],
      ids[2],
    ]);
    expect(updatedContent.scenes.finale.polaroidPhotoIndex).toBe(1);
  });
});

describe("handleUploadPaymentProof", () => {
  it("hanya mengizinkan transisi awaiting_payment -> in_review, memvalidasi ulang konten/kontak/acceptedTermsAt, menyimpan non-publik, dan tidak membocorkan driveFileId", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    // Dari draft -> ditolak (FORBIDDEN)
    const fromDraft = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "bukti.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(fromDraft.ok).toBe(false);
    if (!fromDraft.ok) {
      expect(fromDraft.error.code).toBe("FORBIDDEN");
    }

    // Submit order -> awaiting_payment
    const submitRes = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka Mahendra",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );
    expect(submitRes.ok).toBe(true);

    // Uji Note #1: jika data tersimpan tidak lengkap (mis. corrupted/empty acceptedTermsAt di Sheet), ditolak INVALID_INPUT sebelum upload
    const orderRow = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    const savedTerms = orderRow.acceptedTermsAt;
    orderRow.acceptedTermsAt = "";
    const missingTerms = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "bukti.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(missingTerms.ok).toBe(false);
    if (!missingTerms.ok) {
      expect(missingTerms.error.code).toBe("INVALID_INPUT");
    }
    expect(fixture.drive.savePaymentProof).not.toHaveBeenCalled();

    orderRow.acceptedTermsAt = savedTerms;

    // Uji Note #1: jika konten gift di Sheet tiba-tiba tidak valid/kosong, ditolak INVALID_INPUT
    const giftRow = fixture.gifts.find((g) => g.orderCode === created.orderCode)!;
    const savedContentJson = giftRow.contentJson;
    giftRow.contentJson = JSON.stringify(
      makeCompleteContent({ recipient: { name: "", nickname: "" } }),
    );
    const invalidContent = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "bukti.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(invalidContent.ok).toBe(false);
    if (!invalidContent.ok) {
      expect(invalidContent.error.code).toBe("INVALID_INPUT");
    }
    expect(fixture.drive.savePaymentProof).not.toHaveBeenCalled();

    giftRow.contentJson = savedContentJson;

    // Upload bukti bayar valid
    const proofRes = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "transfer-qris.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(proofRes.ok).toBe(true);
    if (!proofRes.ok) {
      return;
    }
    expect(proofRes.data.orderCode).toBe(created.orderCode);
    expect(proofRes.data.status).toBe("in_review");
    expect(proofRes.data.paidAt).toBe(new Date(BASE_NOW_MS).toISOString());
    expect(JSON.stringify(proofRes.data)).not.toContain("driveFileId");
    expect(JSON.stringify(proofRes.data)).not.toContain("drv_proof");

    expect(fixture.drive.savePaymentProof).toHaveBeenCalledTimes(1);
    expect(orderRow.status).toBe("in_review");
    expect(orderRow.paymentProofFileId).toContain("drv_proof");
  });

  it("menolak bukti bayar dengan magic bytes palsu dan menegakkan rate limit 10/jam per order", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);
    handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );

    // 10 kali gagal magic bytes menghabiskan 10 percobaan per jam
    for (let i = 0; i < 10; i += 1) {
      const bad = handleUploadPaymentProof(
        {
          orderCode: created.orderCode,
          token: created.manageToken,
          filename: "palsu.jpg",
          mime: "image/jpeg",
          dataBase64: VALID_PNG_BASE64,
        },
        fixture.deps,
      );
      expect(bad.ok).toBe(false);
      if (!bad.ok) {
        expect(bad.error.code).toBe("INVALID_INPUT");
      }
    }

    const eleventh = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "bukti.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(eleventh.ok).toBe(false);
    if (!eleventh.ok) {
      expect(eleventh.error.code).toBe("RATE_LIMITED");
    }
  });
});

describe("handleTrack", () => {
  it("hanya mengembalikan status dan cap waktu tanpa membocorkan data pribadi/konten", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);
    handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka Rahasia",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
        customSlug: "dina-rahasia-25",
      },
      fixture.deps,
    );
    const orderRow = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    orderRow.rejectReason = "Catatan sensitif admin";

    const res = handleTrack({ orderCode: created.orderCode }, fixture.deps);
    expect(res.ok).toBe(true);
    if (!res.ok) {
      return;
    }

    expect(Object.keys(res.data).sort()).toEqual([
      "createdAt",
      "draftExpiresAt",
      "expiresAt",
      "isSuspended",
      "orderCode",
      "paidAt",
      "reviewedAt",
      "status",
      "templateId",
      "updatedAt",
    ]);

    const forbiddenKeys = [
      "content",
      "recipient",
      "sender",
      "buyerName",
      "buyerWhatsapp",
      "photos",
      "photoUrls",
      "customSlug",
      "publicId",
      "rejectReason",
      "passwordHint",
      "manageTokenHash",
      "paymentProofFileId",
    ];
    for (const key of forbiddenKeys) {
      expect(res.data).not.toHaveProperty(key);
    }
    const serialized = JSON.stringify(res.data);
    expect(serialized).not.toContain("Dina");
    expect(serialized).not.toContain("Raka");
    expect(serialized).not.toContain("6281234567890");
    expect(serialized).not.toContain("dina-rahasia-25");
    expect(serialized).not.toContain("Catatan sensitif");
  });

  it("menolak kode demo TW-DEMO0001/TW-DEMO0002 secara aman dan menegakkan rate limit per kode (10/10m) & global (60/10m)", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const demo1 = handleTrack({ orderCode: "TW-DEMO0001" }, fixture.deps);
    const demo2 = handleTrack({ orderCode: "TW-DEMO0002" }, fixture.deps);
    expect(demo1.ok).toBe(false);
    expect(demo2.ok).toBe(false);
    if (!demo1.ok) {
      expect(demo1.error.code).toBe("INVALID_INPUT");
    }

    for (let i = 0; i < 10; i += 1) {
      const ok = handleTrack({ orderCode: created.orderCode }, fixture.deps);
      expect(ok.ok).toBe(true);
    }
    const perCodeLimited = handleTrack({ orderCode: created.orderCode }, fixture.deps);
    expect(perCodeLimited.ok).toBe(false);
    if (!perCodeLimited.ok) {
      expect(perCodeLimited.error.code).toBe("RATE_LIMITED");
    }

    // Buat banyak kode berbeda untuk menguji batas global 60/10m (10 sudah terpakai di atas -> 50 lagi)
    for (let i = 0; i < 50; i += 1) {
      const code = `TW-AAAA22${String(i).padStart(2, "0")
        .replace(/0/g, "A")
        .replace(/1/g, "B")}`;
      const r = handleTrack({ orderCode: code }, fixture.deps);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.code).toBe("NOT_FOUND");
      }
    }

    const globalLimited = handleTrack({ orderCode: "TW-ZZZZ9999" }, fixture.deps);
    expect(globalLimited.ok).toBe(false);
    if (!globalLimited.ok) {
      expect(globalLimited.error.code).toBe("RATE_LIMITED");
    }
  });
});

describe("handleGetPreview", () => {
  it("mengembalikan konten penuh, photoUrls, theme, dan musicTrack tanpa menambah viewCount", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);
    const up = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "p.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    if (!up.ok) {
      throw new Error("Upload gagal.");
    }

    handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        theme: { presetId: "sunset", motion: "cinematic" },
        content: makeCompleteContent({
          photos: [{ assetId: up.data.asset.assetId, caption: "Senja" }],
        }),
      },
      fixture.deps,
    );

    const preview = handleGetPreview(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(preview.ok).toBe(true);
    if (!preview.ok) {
      return;
    }

    expect(preview.data.orderCode).toBe(created.orderCode);
    expect(preview.data.theme).toEqual({ presetId: "sunset", motion: "cinematic" });
    expect(preview.data.photoUrls[up.data.asset.assetId]).toContain("thumbnail?id=");
    expect(preview.data.musicTrack?.trackId).toBe("trk_pagi_hangat");
    expect(fixture.repo.incrementGiftViewCount).not.toHaveBeenCalled();

    // Tolak draf expired
    fixture.advanceMs(8 * DAY_MS);
    const expired = handleGetPreview(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.error.code).toBe("EXPIRED");
    }

    // Tolak order deleted
    const row = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    row.status = "deleted";
    const deleted = handleGetPreview(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(deleted.ok).toBe(false);
    if (!deleted.ok) {
      expect(deleted.error.code).toBe("NOT_FOUND");
    }
  });
});

describe("handleCheckSlugAvailability", () => {
  it("memvalidasi format & kata terlarang, mengecek bentrok order & demo, dan mengizinkan excludeOrderCode hanya dengan token valid", () => {
    const fixture = makeOrderFixture();
    const order1 = createOrderForTest(fixture);
    const order2 = createOrderForTest(fixture);

    handleSaveOrder(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        customSlug: "dina-ulang-tahun",
      },
      fixture.deps,
    );

    // Format / reserved invalid
    const invalidSlug = handleCheckSlugAvailability(
      { slug: "admin-dina-1234" },
      fixture.deps,
    );
    expect(invalidSlug.ok).toBe(false);
    if (!invalidSlug.ok) {
      expect(invalidSlug.error.code).toBe("INVALID_INPUT");
    }

    // Bebas
    const available = handleCheckSlugAvailability(
      { slug: "dina-spesial-2026" },
      fixture.deps,
    );
    expect(available).toEqual({
      ok: true,
      data: { available: true, slug: "dina-spesial-2026" },
    });

    // Terpakai oleh demo
    const demoTaken = handleCheckSlugAvailability(
      { slug: "demo-sari-bimo" },
      fixture.deps,
    );
    expect(demoTaken).toEqual({
      ok: true,
      data: { available: false, slug: "demo-sari-bimo" },
    });

    // excludeOrderCode TANPA token atau token salah -> tetap tidak available
    const noTokenExclude = handleCheckSlugAvailability(
      { slug: "dina-ulang-tahun", excludeOrderCode: order1.orderCode },
      fixture.deps,
    );
    const wrongTokenExclude = handleCheckSlugAvailability(
      {
        slug: "dina-ulang-tahun",
        excludeOrderCode: order1.orderCode,
        token: order2.manageToken,
      },
      fixture.deps,
    );
    expect(noTokenExclude).toEqual({
      ok: true,
      data: { available: false, slug: "dina-ulang-tahun" },
    });
    expect(wrongTokenExclude).toEqual({
      ok: true,
      data: { available: false, slug: "dina-ulang-tahun" },
    });

    // excludeOrderCode DENGAN token valid milik order1 -> available: true
    const validExclude = handleCheckSlugAvailability(
      {
        slug: "dina-ulang-tahun",
        excludeOrderCode: order1.orderCode,
        token: order1.manageToken,
      },
      fixture.deps,
    );
    expect(validExclude).toEqual({
      ok: true,
      data: { available: true, slug: "dina-ulang-tahun" },
    });

    // Order deleted mengabaikan slug-nya
    const row1 = fixture.orders.find((o) => o.orderCode === order1.orderCode)!;
    row1.status = "deleted";
    const afterDeleted = handleCheckSlugAvailability(
      { slug: "dina-ulang-tahun" },
      fixture.deps,
    );
    expect(afterDeleted).toEqual({
      ok: true,
      data: { available: true, slug: "dina-ulang-tahun" },
    });
  });

  it("menegakkan rate limit global 60 per 10 menit", () => {
    const fixture = makeOrderFixture();

    for (let i = 0; i < 60; i += 1) {
      const ok = handleCheckSlugAvailability(
        { slug: `cek-slug-ke-${i + 100}` },
        fixture.deps,
      );
      expect(ok.ok).toBe(true);
    }

    const limited = handleCheckSlugAvailability(
      { slug: "cek-slug-terakhir" },
      fixture.deps,
    );
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.error.code).toBe("RATE_LIMITED");
    }
  });
});

describe("Security Hardening (Phase 2 Audit Wave)", () => {
  it("menolak token kelola > 256 karakter dengan FORBIDDEN tanpa memeriksa repository", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);
    vi.clearAllMocks();
    const oversizedToken = "t".repeat(257);

    const res = handleGetOrder(
      { orderCode: created.orderCode, token: oversizedToken },
      fixture.deps,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("FORBIDDEN");
    }
    expect(fixture.repo.findOrderByCode).not.toHaveBeenCalled();
  });

  it("menolak trigger formula pada buyerName dan passwordHint di handleSaveOrder dan handleSubmitOrder", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const badSaveName = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        buyerName: "=SUM(A1:A2)",
      },
      fixture.deps,
    );
    expect(badSaveName.ok).toBe(false);
    if (!badSaveName.ok) {
      expect(badSaveName.error.code).toBe("INVALID_INPUT");
    }

    const badSaveHint = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        password: "rahasia12",
        passwordHint: "@cmd",
      },
      fixture.deps,
    );
    expect(badSaveHint.ok).toBe(false);
    if (!badSaveHint.ok) {
      expect(badSaveHint.error.code).toBe("INVALID_INPUT");
    }

    const badSubmitName = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "+628123",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );
    expect(badSubmitName.ok).toBe(false);
    if (!badSubmitName.ok) {
      expect(badSubmitName.error.code).toBe("INVALID_INPUT");
    }
  });

  it("handleUploadPaymentProof memvalidasi ulang gift.customSlug sebelum mengunggah bukti ke Drive", () => {
    const fixture = makeOrderFixture();
    const order1 = createOrderForTest(fixture);
    const order2 = createOrderForTest(fixture);

    handleSubmitOrder(
      {
        orderCode: order1.orderCode,
        token: order1.manageToken,
        acceptedTerms: true,
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
        customSlug: "slug-rebut-2026",
      },
      fixture.deps,
    );

    handleSubmitOrder(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        acceptedTerms: true,
        buyerName: "Dina",
        buyerWhatsapp: "081234567891",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );

    // Simulasikan order2 memiliki customSlug yang sekarang bentrok dengan order1 (atau invalid)
    const gift2 = fixture.gifts.find((g) => g.orderCode === order2.orderCode)!;
    gift2.customSlug = "slug-rebut-2026";

    const conflictProof = handleUploadPaymentProof(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        filename: "bukti.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(conflictProof.ok).toBe(false);
    if (!conflictProof.ok) {
      expect(conflictProof.error.code).toBe("INVALID_INPUT");
    }
    expect(fixture.drive.savePaymentProof).not.toHaveBeenCalled();

    // Format customSlug tidak valid (mis. reserved) juga ditolak sebelum upload Drive
    gift2.customSlug = "admin-order-2";
    const invalidSlugProof = handleUploadPaymentProof(
      {
        orderCode: order2.orderCode,
        token: order2.manageToken,
        filename: "bukti.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(invalidSlugProof.ok).toBe(false);
    if (!invalidSlugProof.ok) {
      expect(invalidSlugProof.error.code).toBe("INVALID_INPUT");
    }
    expect(fixture.drive.savePaymentProof).not.toHaveBeenCalled();
  });

  it("handleSaveOrder dan handleSubmitOrder meneruskan guard ke updateOrderAndGift serta memetakan CONFLICT_STATUS & CONFLICT_SLUG", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const updateSpy = vi.spyOn(fixture.repo, "updateOrderAndGift");

    updateSpy.mockImplementationOnce(() => {
      throw new Error("CONFLICT_STATUS");
    });
    const saveConflictStatus = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        buyerName: "Raka",
        customSlug: "slug-baru-raka",
      },
      fixture.deps,
    );
    expect(saveConflictStatus.ok).toBe(false);
    if (!saveConflictStatus.ok) {
      expect(saveConflictStatus.error.code).toBe("FORBIDDEN");
    }
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        guard: expect.objectContaining({
          allowedStatuses: expect.arrayContaining(["draft"]),
          uniqueCustomSlug: "slug-baru-raka",
        }),
      }),
    );

    updateSpy.mockImplementationOnce(() => {
      throw new Error("CONFLICT_SLUG");
    });
    const saveConflictSlug = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        customSlug: "slug-rebutan",
      },
      fixture.deps,
    );
    expect(saveConflictSlug.ok).toBe(false);
    if (!saveConflictSlug.ok) {
      expect(saveConflictSlug.error.code).toBe("INVALID_INPUT");
    }

    updateSpy.mockImplementationOnce(() => {
      throw new Error("CONFLICT_STATUS");
    });
    const submitConflictStatus = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
        customSlug: "slug-submit-unik",
      },
      fixture.deps,
    );
    expect(submitConflictStatus.ok).toBe(false);
    if (!submitConflictStatus.ok) {
      expect(submitConflictStatus.error.code).toBe("FORBIDDEN");
    }

    updateSpy.mockImplementationOnce(() => {
      throw new Error("CONFLICT_SLUG");
    });
    const submitConflictSlug = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
        customSlug: "slug-submit-rebutan",
      },
      fixture.deps,
    );
    expect(submitConflictSlug.ok).toBe(false);
    if (!submitConflictSlug.ok) {
      expect(submitConflictSlug.error.code).toBe("INVALID_INPUT");
    }
  });

  it("handleUploadPhoto & handleUploadPaymentProof melakukan rollback Drive dan mengembalikan error yang tepat saat terjadi CONFLICT_STATUS / QUOTA_EXCEEDED", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    const addAssetSpy = vi.spyOn(fixture.repo, "addAssetRecord");

    addAssetSpy.mockImplementationOnce(() => {
      throw new Error("QUOTA_EXCEEDED");
    });
    const photoQuotaErr = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "foto.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(photoQuotaErr.ok).toBe(false);
    if (!photoQuotaErr.ok) {
      expect(photoQuotaErr.error.code).toBe("INVALID_INPUT");
    }
    expect(fixture.drive.removeFilePermanently).toHaveBeenCalledTimes(1);
    expect(addAssetSpy).toHaveBeenCalledWith(
      expect.objectContaining({ orderCode: created.orderCode }),
      {
        allowedOrderStatuses: ["draft", "awaiting_payment", "rejected"],
        maxPhotos: 12,
      },
    );

    addAssetSpy.mockImplementationOnce(() => {
      throw new Error("CONFLICT_STATUS");
    });
    const photoStatusErr = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "foto2.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(photoStatusErr.ok).toBe(false);
    if (!photoStatusErr.ok) {
      expect(photoStatusErr.error.code).toBe("FORBIDDEN");
    }
    expect(fixture.drive.removeFilePermanently).toHaveBeenCalledTimes(2);

    // Siapkan order awaiting_payment lalu simulasikan CONFLICT_STATUS saat uploadPaymentProof
    handleSubmitOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        acceptedTerms: true,
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        theme: { presetId: "rose", motion: "calm" },
        content: makeCompleteContent(),
      },
      fixture.deps,
    );

    const proofSpy = vi.spyOn(
      fixture.repo,
      "recordPaymentProofAndSubmitReview",
    );
    proofSpy.mockImplementationOnce(() => {
      throw new Error("CONFLICT_STATUS");
    });

    const proofConflict = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        filename: "bukti.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(proofConflict.ok).toBe(false);
    if (!proofConflict.ok) {
      expect(proofConflict.error.code).toBe("FORBIDDEN");
    }
    expect(fixture.drive.removeFilePermanently).toHaveBeenCalledTimes(3);
  });
});

describe("Security Hardening [MED-1] (Task 0 Fase 3)", () => {
  it("handleCreateOrder memanggil cache.withLock untuk rate limit globalnya dan meneruskan SERVER_BUSY", () => {
    const fixture = makeOrderFixture();
    const withLockSpy = vi.fn((fn: () => unknown) => fn());
    fixture.deps.cache = {
      get: fixture.deps.cache.get.bind(fixture.deps.cache),
      put: fixture.deps.cache.put.bind(fixture.deps.cache),
      withLock: <T>(fn: () => T): T => withLockSpy(fn) as T,
    };

    const res = handleCreateOrder({ templateId: "birthday-story" }, fixture.deps);
    expect(res.ok).toBe(true);
    expect(withLockSpy).toHaveBeenCalledTimes(1);

    withLockSpy.mockImplementationOnce(() => {
      throw new Error("SERVER_BUSY");
    });
    expect(() =>
      handleCreateOrder({ templateId: "birthday-story" }, fixture.deps),
    ).toThrow("SERVER_BUSY");
  });

  it("authorizeOrderAccess (getOrder/saveOrder/getPreview) menolak RATE_LIMITED setelah 15 kegagalan token tanpa membaca repo lagi, dan panggilan valid sebelumnya tidak menambah penghitung gagal", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    // 20 panggilan valid berturut-turut tidak menambah penghitung gagal
    for (let i = 0; i < 20; i += 1) {
      const validGet = handleGetOrder(
        { orderCode: created.orderCode, token: created.manageToken },
        fixture.deps,
      );
      expect(validGet.ok).toBe(true);
    }

    // 15 kegagalan campuran (token kosong, token salah pada getOrder/saveOrder/getPreview)
    for (let i = 0; i < 5; i += 1) {
      const r1 = handleGetOrder(
        { orderCode: created.orderCode, token: "" },
        fixture.deps,
      );
      expect(r1.ok).toBe(false);
      if (!r1.ok) expect(r1.error.code).toBe("FORBIDDEN");

      const r2 = handleSaveOrder(
        { orderCode: created.orderCode, token: "token-salah", buyerName: "X" },
        fixture.deps,
      );
      expect(r2.ok).toBe(false);
      if (!r2.ok) expect(r2.error.code).toBe("FORBIDDEN");

      const r3 = handleGetPreview(
        { orderCode: created.orderCode, token: "token-palsu" },
        fixture.deps,
      );
      expect(r3.ok).toBe(false);
      if (!r3.ok) expect(r3.error.code).toBe("FORBIDDEN");
    }

    // Percobaan ke-16 (bahkan dengan token valid) -> RATE_LIMITED tanpa membaca repo
    vi.clearAllMocks();
    const blockedGet = handleGetOrder(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(blockedGet.ok).toBe(false);
    if (!blockedGet.ok) {
      expect(blockedGet.error.code).toBe("RATE_LIMITED");
    }

    const blockedSave = handleSaveOrder(
      { orderCode: created.orderCode, token: created.manageToken, buyerName: "Dina" },
      fixture.deps,
    );
    expect(blockedSave.ok).toBe(false);
    if (!blockedSave.ok) {
      expect(blockedSave.error.code).toBe("RATE_LIMITED");
    }

    const blockedPreview = handleGetPreview(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(blockedPreview.ok).toBe(false);
    if (!blockedPreview.ok) {
      expect(blockedPreview.error.code).toBe("RATE_LIMITED");
    }

    expect(fixture.repo.findOrderByCode).not.toHaveBeenCalled();
  });

  it("KEAMANAN [MED-1]: authorizeOrderAccess mencatat kegagalan auth atomik untuk orderCode yang tidak ditemukan (mencegah probing) dan menolak RATE_LIMITED pada percobaan ke-16", () => {
    const fixture = makeOrderFixture();
    const withLockSpy = vi.fn((fn: () => unknown) => fn());
    const baseCache = fixture.deps.cache;
    fixture.deps.cache = {
      get: baseCache.get.bind(baseCache),
      put: baseCache.put.bind(baseCache),
      withLock: <T>(fn: () => T): T => withLockSpy(fn) as T,
    };

    const unknownCode = "TW-N2P34567";
    for (let i = 0; i < 15; i += 1) {
      const res = handleGetOrder(
        { orderCode: unknownCode, token: "token-probing" },
        fixture.deps,
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("NOT_FOUND");
      }
    }

    // 15 kegagalan x 2 (per-order + global) = 30 panggilan cache.withLock
    expect(withLockSpy).toHaveBeenCalledTimes(30);

    vi.clearAllMocks();
    const blocked = handleGetOrder(
      { orderCode: unknownCode, token: "token-probing" },
      fixture.deps,
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe("RATE_LIMITED");
    }
    expect(fixture.repo.findOrderByCode).not.toHaveBeenCalled();
  });

  it("handleSaveOrder menolak RATE_LIMITED setelah melampaui SAVE_ORDER_RATE_LIMIT (90/10 menit per order)", () => {
    const fixture = makeOrderFixture();
    const created = createOrderForTest(fixture);

    for (let i = 0; i < 90; i += 1) {
      const ok = handleSaveOrder(
        {
          orderCode: created.orderCode,
          token: created.manageToken,
          buyerName: `Raka ${i}`,
        },
        fixture.deps,
      );
      expect(ok.ok).toBe(true);
    }

    vi.clearAllMocks();
    const limited = handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        buyerName: "Raka 91",
      },
      fixture.deps,
    );
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.error.code).toBe("RATE_LIMITED");
    }
    expect(fixture.repo.updateOrderAndGift).not.toHaveBeenCalled();
  });
});

describe("Admin Signature (?a=) & adminPreviewLink (Task 2 Fase 3)", () => {
  it("createOrder mengisi Orders.adminPreviewLink (/preview/... dan full URL) tanpa membocorkan ADMIN_SECRET/adminSig ke respons pembeli, dan submitOrder/uploadPaymentProof ikut memperbaruinya", () => {
    // 1. Tanpa siteBaseUrl -> relative /preview/TW-...?a=<sig>
    const relFixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const relRes = handleCreateOrder({ templateId: "birthday-story" }, relFixture.deps);
    expect(relRes.ok).toBe(true);
    if (!relRes.ok) return;

    const relOrder = relFixture.orders.find((o) => o.orderCode === relRes.data.orderCode)!;
    const expectedSig = createAdminSignature(TEST_ADMIN_SECRET, relRes.data.orderCode);
    expect(relOrder.adminPreviewLink).toBe(`/preview/${relRes.data.orderCode}?a=${expectedSig}`);

    const serializedRel = JSON.stringify(relRes.data);
    expect(serializedRel).not.toContain(TEST_ADMIN_SECRET);
    expect(serializedRel).not.toContain(expectedSig);
    expect(serializedRel).not.toContain("adminPreviewLink");
    expect(serializedRel).not.toContain("adminSig");

    // 2. Dengan siteBaseUrl ber-trailing slash -> full URL
    const fullFixture = makeOrderFixture({
      adminSecret: TEST_ADMIN_SECRET,
      siteBaseUrl: "https://hadiah.example.com/",
    });
    const fullRes = handleCreateOrder({ templateId: "birthday-story" }, fullFixture.deps);
    expect(fullRes.ok).toBe(true);
    if (!fullRes.ok) return;

    const fullOrder = fullFixture.orders.find((o) => o.orderCode === fullRes.data.orderCode)!;
    const fullSig = createAdminSignature(TEST_ADMIN_SECRET, fullRes.data.orderCode);
    expect(fullOrder.adminPreviewLink).toBe(
      `https://hadiah.example.com/preview/${fullRes.data.orderCode}?a=${fullSig}`,
    );

    // 3. Jika order awal dibuat sebelum ADMIN_SECRET/SITE_URL ada, submitOrder & uploadPaymentProof mengisinya
    const lateFixture = makeOrderFixture();
    const lateCreated = createOrderForTest(lateFixture);
    const lateOrder = lateFixture.orders.find((o) => o.orderCode === lateCreated.orderCode)!;
    expect(lateOrder.adminPreviewLink).toBe("");

    lateFixture.deps.getAdminSecret = () => TEST_ADMIN_SECRET;
    lateFixture.deps.siteBaseUrl = "https://hadiah.example.com";

    const submitted = handleSubmitOrder(
      {
        orderCode: lateCreated.orderCode,
        token: lateCreated.manageToken,
        buyerName: "Dina",
        buyerWhatsapp: "081234567890",
        acceptedTerms: true,
        content: makeCompleteContent(),
      },
      lateFixture.deps,
    );
    expect(submitted.ok).toBe(true);
    const lateSig = createAdminSignature(TEST_ADMIN_SECRET, lateCreated.orderCode);
    expect(lateOrder.adminPreviewLink).toBe(
      `https://hadiah.example.com/preview/${lateCreated.orderCode}?a=${lateSig}`,
    );

    // Reset lalu cek uploadPaymentProof
    lateOrder.adminPreviewLink = "";
    const proof = handleUploadPaymentProof(
      {
        orderCode: lateCreated.orderCode,
        token: lateCreated.manageToken,
        filename: "bukti.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      lateFixture.deps,
    );
    expect(proof.ok).toBe(true);
    expect(lateOrder.adminPreviewLink).toBe(
      `https://hadiah.example.com/preview/${lateCreated.orderCode}?a=${lateSig}`,
    );
  });

  it("getPreview dengan adminSig valid berhasil pada in_review, active, expired, dan draf lewat draftExpiresAt dengan accessMode: 'admin'", () => {
    const fixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const created = createOrderForTest(fixture);
    const order = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    const adminSig = createAdminSignature(TEST_ADMIN_SECRET, created.orderCode);

    // Buyer mode -> accessMode: "buyer"
    const buyerPreview = handleGetPreview(
      { orderCode: created.orderCode, token: created.manageToken },
      fixture.deps,
    );
    expect(buyerPreview.ok).toBe(true);
    if (buyerPreview.ok) {
      expect(buyerPreview.data.accessMode).toBe("buyer");
    }

    // Draf lewat masa berlaku (draftExpiresAt) -> tetap diizinkan untuk admin
    fixture.advanceMs(10 * DAY_MS);
    const expiredDraftPreview = handleGetPreview(
      { orderCode: created.orderCode, adminSig },
      fixture.deps,
    );
    expect(expiredDraftPreview.ok).toBe(true);
    if (expiredDraftPreview.ok) {
      expect(expiredDraftPreview.data.accessMode).toBe("admin");
    }

    // Status in_review, active, expired -> tetap diizinkan untuk admin & tidak menambah viewCount
    for (const status of ["in_review", "active", "expired"] as const) {
      order.status = status;
      const res = handleGetPreview(
        { orderCode: created.orderCode, adminSig },
        fixture.deps,
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.status).toBe(status);
        expect(res.data.accessMode).toBe("admin");
      }
    }
    expect(fixture.repo.incrementGiftViewCount).not.toHaveBeenCalled();
  });

  it("getPreview & getOrder menolak adminSig salah (FORBIDDEN), menghitung order_auth_fail, dan tidak fallback ke token pembeli", () => {
    const fixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const created = createOrderForTest(fixture);
    const validSig = createAdminSignature(TEST_ADMIN_SECRET, created.orderCode);

    // Bahkan jika token pembeli valid ikut dikirim, adminSig salah tetap FORBIDDEN (tidak fallback)
    const badWithBuyerToken = handleGetOrder(
      { orderCode: created.orderCode, adminSig: "sig-palsu", token: created.manageToken },
      fixture.deps,
    );
    expect(badWithBuyerToken.ok).toBe(false);
    if (!badWithBuyerToken.ok) {
      expect(badWithBuyerToken.error.code).toBe("FORBIDDEN");
    }

    // 14 kegagalan lagi (total 15) campuran getPreview & getOrder
    for (let i = 0; i < 7; i += 1) {
      const p = handleGetPreview(
        { orderCode: created.orderCode, adminSig: `salah-${i}` },
        fixture.deps,
      );
      expect(p.ok).toBe(false);
      if (!p.ok) expect(p.error.code).toBe("FORBIDDEN");

      const g = handleGetOrder(
        { orderCode: created.orderCode, adminSig: `salah-g-${i}` },
        fixture.deps,
      );
      expect(g.ok).toBe(false);
      if (!g.ok) expect(g.error.code).toBe("FORBIDDEN");
    }

    // Percobaan ke-16 dengan adminSig VALID -> RATE_LIMITED
    const rateLimited = handleGetPreview(
      { orderCode: created.orderCode, adminSig: validSig },
      fixture.deps,
    );
    expect(rateLimited.ok).toBe(false);
    if (!rateLimited.ok) {
      expect(rateLimited.error.code).toBe("RATE_LIMITED");
    }
  });

  it("getPreview & getOrder fail-closed (INTERNAL) saat adminSig dikirim tetapi ADMIN_SECRET belum disetel atau tidak valid", () => {
    const missingFixture = makeOrderFixture(); // getAdminSecret tidak tersedia
    const created = createOrderForTest(missingFixture);

    for (const actionFn of [handleGetPreview, handleGetOrder]) {
      const res = actionFn(
        {
          orderCode: created.orderCode,
          adminSig: "apa-saja",
          token: created.manageToken, // tidak boleh fallback ke buyer
        },
        missingFixture.deps,
      );
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INTERNAL");
      }
    }

    const shortFixture = makeOrderFixture({ adminSecret: "pendek" });
    const created2 = createOrderForTest(shortFixture);
    const shortRes = handleGetOrder(
      { orderCode: created2.orderCode, adminSig: "apa-saja" },
      shortFixture.deps,
    );
    expect(shortRes.ok).toBe(false);
    if (!shortRes.ok) {
      expect(shortRes.error.code).toBe("INTERNAL");
    }
  });

  it("getOrder dengan adminSig pada in_review & active mengembalikan canEdit: true & accessMode: 'admin', sedangkan ?t= tetap canEdit: false & accessMode: 'buyer'", () => {
    const fixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const created = createOrderForTest(fixture);
    const order = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    const adminSig = createAdminSignature(TEST_ADMIN_SECRET, created.orderCode);

    for (const status of ["in_review", "active"] as const) {
      order.status = status;

      const buyerRes = handleGetOrder(
        { orderCode: created.orderCode, token: created.manageToken },
        fixture.deps,
      );
      expect(buyerRes.ok).toBe(true);
      if (buyerRes.ok) {
        expect(buyerRes.data.canEdit).toBe(false);
        expect(buyerRes.data.accessMode).toBe("buyer");
      }

      const adminRes = handleGetOrder(
        { orderCode: created.orderCode, adminSig },
        fixture.deps,
      );
      expect(adminRes.ok).toBe(true);
      if (adminRes.ok) {
        expect(adminRes.data.canEdit).toBe(true);
        expect(adminRes.data.accessMode).toBe("admin");
      }
    }

    // Order deleted tetap NOT_FOUND untuk admin
    order.status = "deleted";
    const deletedRes = handleGetOrder(
      { orderCode: created.orderCode, adminSig },
      fixture.deps,
    );
    expect(deletedRes.ok).toBe(false);
    if (!deletedRes.ok) {
      expect(deletedRes.error.code).toBe("NOT_FOUND");
    }
  });

  it("saveOrder, uploadPhoto, deletePhoto dengan adminSig berhasil pada in_review & active, dan saveOrder admin menulis Audit ADMIN_EDIT_ORDER", () => {
    const fixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const created = createOrderForTest(fixture);
    const order = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    const adminSig = createAdminSignature(TEST_ADMIN_SECRET, created.orderCode);

    order.status = "in_review";

    // Upload photo pada in_review sebagai admin
    const up = handleUploadPhoto(
      {
        orderCode: created.orderCode,
        adminSig,
        filename: "admin-photo.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(up.ok).toBe(true);
    if (!up.ok) return;

    // saveOrder pada in_review memvalidasi content & theme secara strict, tetapi mengizinkan buyerName/buyerWhatsapp kosong
    const incompleteSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        adminSig,
        content: { recipient: { name: "" } },
      },
      fixture.deps,
    );
    expect(incompleteSave.ok).toBe(false);
    if (!incompleteSave.ok) {
      expect(incompleteSave.error.code).toBe("INVALID_INPUT");
    }

    // Namun jika buyerWhatsapp diisi format salah, tetap ditolak
    const badWaSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        adminSig,
        buyerWhatsapp: "bukan-nomor",
        content: makeCompleteContent(),
      },
      fixture.deps,
    );
    expect(badWaSave.ok).toBe(false);
    if (!badWaSave.ok) {
      expect(badWaSave.error.code).toBe("INVALID_INPUT");
    }

    // saveOrder lengkap dengan buyerName & buyerWhatsapp kosong berhasil (internal test order) & menulis Audit
    const validAdminSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        adminSig,
        buyerName: "",
        buyerWhatsapp: "",
        theme: { presetId: "midnight-gold", motion: "cinematic" },
        content: makeCompleteContent({
          photos: [{ assetId: up.data.asset.assetId, caption: "Kenangan" }],
        }),
      },
      fixture.deps,
    );
    expect(validAdminSave.ok).toBe(true);
    expect(fixture.audits).toHaveLength(1);
    expect(fixture.audits[0]).toMatchObject({
      adminEmail: "admin-link",
      action: "ADMIN_EDIT_ORDER",
      orderCode: created.orderCode,
    });

    // Status active -> saveOrder & deletePhoto sebagai admin tetap berhasil & menulis Audit lagi
    order.status = "active";
    const activeSave = handleSaveOrder(
      {
        orderCode: created.orderCode,
        adminSig,
        content: makeCompleteContent({
          recipient: { name: "Dina Baru", nickname: "Dina" },
          photos: [{ assetId: up.data.asset.assetId, caption: "Diubah admin" }],
        }),
      },
      fixture.deps,
    );
    expect(activeSave.ok).toBe(true);
    expect(fixture.audits).toHaveLength(2);

    const del = handleDeletePhoto(
      {
        orderCode: created.orderCode,
        adminSig,
        assetId: up.data.asset.assetId,
      },
      fixture.deps,
    );
    expect(del.ok).toBe(true);
  });

  it("submitOrder dan uploadPaymentProof menolak adminSig dengan FORBIDDEN", () => {
    const fixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const created = createOrderForTest(fixture);
    const order = fixture.orders.find((o) => o.orderCode === created.orderCode)!;
    const adminSig = createAdminSignature(TEST_ADMIN_SECRET, created.orderCode);

    const submitDenied = handleSubmitOrder(
      {
        orderCode: created.orderCode,
        adminSig,
        token: created.manageToken,
        buyerName: "Dina",
        buyerWhatsapp: "081234567890",
        acceptedTerms: true,
        content: makeCompleteContent(),
      },
      fixture.deps,
    );
    expect(submitDenied.ok).toBe(false);
    if (!submitDenied.ok) {
      expect(submitDenied.error.code).toBe("FORBIDDEN");
    }

    order.status = "awaiting_payment";
    const proofDenied = handleUploadPaymentProof(
      {
        orderCode: created.orderCode,
        adminSig,
        token: created.manageToken,
        filename: "bukti.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(proofDenied.ok).toBe(false);
    if (!proofDenied.ok) {
      expect(proofDenied.error.code).toBe("FORBIDDEN");
    }
  });

  it("checkSlugAvailability mendukung adminSig untuk excludeOrderCode", () => {
    const fixture = makeOrderFixture({ adminSecret: TEST_ADMIN_SECRET });
    const created = createOrderForTest(fixture);
    const adminSig = createAdminSignature(TEST_ADMIN_SECRET, created.orderCode);

    handleSaveOrder(
      {
        orderCode: created.orderCode,
        token: created.manageToken,
        customSlug: "slug-milik-dina",
      },
      fixture.deps,
    );

    const wrongAdmin = handleCheckSlugAvailability(
      {
        slug: "slug-milik-dina",
        excludeOrderCode: created.orderCode,
        adminSig: "sig-palsu",
      },
      fixture.deps,
    );
    expect(wrongAdmin).toEqual({
      ok: true,
      data: { available: false, slug: "slug-milik-dina" },
    });

    const validAdmin = handleCheckSlugAvailability(
      {
        slug: "slug-milik-dina",
        excludeOrderCode: created.orderCode,
        adminSig,
      },
      fixture.deps,
    );
    expect(validAdmin).toEqual({
      ok: true,
      data: { available: true, slug: "slug-milik-dina" },
    });
  });
});

function makeCompleteAnniversaryContent(overrides?: Record<string, unknown>) {
  return {
    meta: { templateId: "anniversary", schemaVersion: 1, lang: "id" },
    recipient: { name: "Nadia", nickname: "Nad" },
    sender: { name: "Raka" },
    music: { mode: "library", trackId: "trk_pagi_hangat" },
    photos: [],
    scenes: {
      loading: { text: "Menyiapkan kisah kita..." },
      hook: { text: "Ada cerita singkat untukmu", nickname: "Nad" },
      hero: {
        title: "Dua Tahun Bersama",
        subtitle: "Setiap langkah terasa hangat.",
        cta: "Mulai",
      },
      timeline: {
        items: [
          { date: "Jan 2024", title: "Awal", text: "Kopi pertama.", photoIndex: null },
          { date: "Jun 2024", title: "Liburan", text: "Jalan ke bukit.", photoIndex: null },
          { date: "Jan 2025", title: "Rayakan", text: "Makan malam.", photoIndex: null },
        ],
      },
      gallery: { enabled: false, captionsFromPhotos: true },
      letter: { enabled: true, text: "Terima kasih untuk semuanya." },
      interactive: {
        enabled: true,
        question: "Jalan sore lagi minggu ini?",
        yesLabel: "Ayo!",
        noLabel: "Sibuk",
        afterYes: "Sampai ketemu jam empat!",
      },
      closing: {
        headline: "Selalu Bersama",
        date: "14 Oktober 2026",
        message: "Untuk hari-hari baik ke depan.",
      },
    },
    ...overrides,
  };
}

function makeCompleteGreetingLiteContent(overrides?: Record<string, unknown>) {
  return {
    meta: { templateId: "greeting-lite", schemaVersion: 1, lang: "id" },
    recipient: { name: "Laras", nickname: "Las" },
    sender: { name: "Dimas" },
    music: { mode: "none" },
    photos: [],
    scenes: {
      occasion: "terima_kasih",
      cover: { title: "" },
      message: { text: "Terima kasih atas bantuanmu minggu ini." },
      photos: { enabled: false },
      closing: { text: "Sukses selalu!", signature: "Dimas" },
    },
    ...overrides,
  };
}

describe("Dukungan Multi-Template (anniversary & greeting-lite)", () => {
  it("handleCreateOrder membuat draf awal sesuai template untuk anniversary dan greeting-lite", () => {
    const fixture = makeOrderFixture();

    const anniv = handleCreateOrder({ templateId: "anniversary" }, fixture.deps);
    expect(anniv.ok).toBe(true);
    if (anniv.ok) {
      expect(anniv.data.templateId).toBe("anniversary");
      const savedGift = fixture.gifts.find((g) => g.orderCode === anniv.data.orderCode)!;
      const content = JSON.parse(savedGift.contentJson);
      expect(content.meta.templateId).toBe("anniversary");
      expect(content.scenes.timeline.items).toEqual([]);
    }

    const greet = handleCreateOrder({ templateId: "greeting-lite" }, fixture.deps);
    expect(greet.ok).toBe(true);
    if (greet.ok) {
      expect(greet.data.templateId).toBe("greeting-lite");
      const savedGift = fixture.gifts.find((g) => g.orderCode === greet.data.orderCode)!;
      const content = JSON.parse(savedGift.contentJson);
      expect(content.meta.templateId).toBe("greeting-lite");
      expect(content.scenes.occasion).toBe("ulang_tahun");
    }
  });

  it("handleSaveOrder, handleSubmitOrder, dan handleUploadPaymentProof penuh untuk anniversary dan greeting-lite", () => {
    const fixture = makeOrderFixture();

    const anniv = createOrderForTest(fixture, { templateId: "anniversary" });
    const annivSave = handleSaveOrder(
      {
        orderCode: anniv.orderCode,
        token: anniv.manageToken,
        buyerName: "Raka",
        buyerWhatsapp: "081234567890",
        content: {
          recipient: { name: "Nadia" },
          scenes: { hero: { title: "Kisah Kita" } },
        },
      },
      fixture.deps,
    );
    expect(annivSave.ok).toBe(true);

    const annivSubmit = handleSubmitOrder(
      {
        orderCode: anniv.orderCode,
        token: anniv.manageToken,
        acceptedTerms: true,
        content: makeCompleteAnniversaryContent(),
      },
      fixture.deps,
    );
    expect(annivSubmit.ok).toBe(true);

    const annivProof = handleUploadPaymentProof(
      {
        orderCode: anniv.orderCode,
        token: anniv.manageToken,
        filename: "bukti.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(annivProof.ok).toBe(true);
    if (annivProof.ok) {
      expect(annivProof.data.status).toBe("in_review");
    }

    const greet = createOrderForTest(fixture, { templateId: "greeting-lite" });
    const greetSave = handleSaveOrder(
      {
        orderCode: greet.orderCode,
        token: greet.manageToken,
        buyerName: "Dimas",
        buyerWhatsapp: "081234567891",
        content: {
          scenes: { occasion: "semangat" },
        },
      },
      fixture.deps,
    );
    expect(greetSave.ok).toBe(true);

    const greetSubmit = handleSubmitOrder(
      {
        orderCode: greet.orderCode,
        token: greet.manageToken,
        acceptedTerms: true,
        content: makeCompleteGreetingLiteContent(),
      },
      fixture.deps,
    );
    expect(greetSubmit.ok).toBe(true);

    const savedGreetGift = fixture.gifts.find((g) => g.orderCode === greet.orderCode)!;
    expect(JSON.parse(savedGreetGift.contentJson).scenes.cover.title).toBe(
      "Terima Kasih Banyak",
    );

    const greetProof = handleUploadPaymentProof(
      {
        orderCode: greet.orderCode,
        token: greet.manageToken,
        filename: "bukti-g.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(greetProof.ok).toBe(true);
  });

  it("handleUploadPhoto menegakkan kuota maks 4 foto untuk greeting-lite dan maks 12 foto untuk anniversary", () => {
    const fixture = makeOrderFixture();
    const greet = createOrderForTest(fixture, { templateId: "greeting-lite" });

    for (let i = 0; i < 4; i += 1) {
      const okUp = handleUploadPhoto(
        {
          orderCode: greet.orderCode,
          token: greet.manageToken,
          filename: `g-${i}.jpg`,
          mime: "image/jpeg",
          dataBase64: VALID_JPEG_BASE64,
        },
        fixture.deps,
      );
      expect(okUp.ok).toBe(true);
    }

    const fifthGreet = handleUploadPhoto(
      {
        orderCode: greet.orderCode,
        token: greet.manageToken,
        filename: "g-5.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      },
      fixture.deps,
    );
    expect(fifthGreet.ok).toBe(false);
    if (!fifthGreet.ok) {
      expect(fifthGreet.error.code).toBe("INVALID_INPUT");
      expect(fifthGreet.error.message).toBe("Maksimal 4 foto untuk template ini.");
    }

    const anniv = createOrderForTest(fixture, { templateId: "anniversary" });
    for (let i = 0; i < 12; i += 1) {
      const okUp = handleUploadPhoto(
        {
          orderCode: anniv.orderCode,
          token: anniv.manageToken,
          filename: `a-${i}.png`,
          mime: "image/png",
          dataBase64: VALID_PNG_BASE64,
        },
        fixture.deps,
      );
      expect(okUp.ok).toBe(true);
    }

    const thirteenthAnniv = handleUploadPhoto(
      {
        orderCode: anniv.orderCode,
        token: anniv.manageToken,
        filename: "a-13.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      },
      fixture.deps,
    );
    expect(thirteenthAnniv.ok).toBe(false);
    if (!thirteenthAnniv.ok) {
      expect(thirteenthAnniv.error.code).toBe("INVALID_INPUT");
      expect(thirteenthAnniv.error.message).toBe("Maksimal 12 foto untuk template ini.");
    }
  });

  it("handleDeletePhoto pada anniversary menyesuaikan scenes.timeline.items[].photoIndex ([0, 1, 2, null] -> [0, null, 1, null])", () => {
    const fixture = makeOrderFixture();
    const anniv = createOrderForTest(fixture, { templateId: "anniversary" });

    const uploadedIds: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const up = handleUploadPhoto(
        {
          orderCode: anniv.orderCode,
          token: anniv.manageToken,
          filename: `momen-${i}.jpg`,
          mime: "image/jpeg",
          dataBase64: VALID_JPEG_BASE64,
        },
        fixture.deps,
      );
      if (!up.ok) {
        throw new Error("Upload gagal pada setup tes deletePhoto anniversary.");
      }
      uploadedIds.push(up.data.asset.assetId);
    }

    const saveRes = handleSaveOrder(
      {
        orderCode: anniv.orderCode,
        token: anniv.manageToken,
        content: makeCompleteAnniversaryContent({
          photos: uploadedIds.map((assetId, idx) => ({
            assetId,
            caption: `Foto ${idx}`,
          })),
          scenes: {
            ...makeCompleteAnniversaryContent().scenes,
            timeline: {
              items: [
                { date: "1", title: "M1", text: "T1", photoIndex: 0 },
                { date: "2", title: "M2", text: "T2", photoIndex: 1 },
                { date: "3", title: "M3", text: "T3", photoIndex: 2 },
                { date: "4", title: "M4", text: "T4", photoIndex: null },
              ],
            },
          },
        }),
      },
      fixture.deps,
    );
    expect(saveRes.ok).toBe(true);

    const delRes = handleDeletePhoto(
      {
        orderCode: anniv.orderCode,
        token: anniv.manageToken,
        assetId: uploadedIds[1],
      },
      fixture.deps,
    );
    expect(delRes.ok).toBe(true);

    const updatedGift = fixture.gifts.find((g) => g.orderCode === anniv.orderCode)!;
    const updatedContent = JSON.parse(updatedGift.contentJson);
    expect(updatedContent.photos.map((p: { assetId: string }) => p.assetId)).toEqual([
      uploadedIds[0],
      uploadedIds[2],
    ]);
    expect(
      updatedContent.scenes.timeline.items.map(
        (it: { photoIndex: number | null }) => it.photoIndex,
      ),
    ).toEqual([0, null, 1, null]);
  });
});
