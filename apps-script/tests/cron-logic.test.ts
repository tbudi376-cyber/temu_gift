import { describe, expect, it, vi } from "vitest";
import {
  type AdminRepository,
  DEMO_ORDER_CODES,
} from "../src/core/admin-actions";
import {
  DEFAULT_CRON_BATCH_LIMIT,
  DEFAULT_CRON_MAX_DURATION_MS,
  runDailyMaintenanceCore,
} from "../src/core/cron-logic";
import type {
  AssetFullRecord,
  AuditEntry,
  GiftRecord,
  MusicTrackRecord,
  OrderFullRecord,
  ReportRecord,
  TemplateRecord,
} from "../src/core/handlers";
import type { OrderDriveStore } from "../src/core/order-handlers";

const BASE_NOW_MS = Date.UTC(2026, 11, 1, 3, 0, 0); // 2026-12-01T03:00:00.000Z
const DAY_MS = 24 * 60 * 60 * 1000;
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

function makeOrderCode(index: number): string {
  let n = index;
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    out = CODE_ALPHABET[n % CODE_ALPHABET.length] + out;
    n = Math.floor(n / CODE_ALPHABET.length);
  }
  return `TW-${out}`;
}

function makeOrder(overrides: Partial<OrderFullRecord> = {}): OrderFullRecord {
  const createdIso = new Date(BASE_NOW_MS - 10 * DAY_MS).toISOString();
  return {
    orderCode: "TW-ABCD2345",
    templateId: "birthday-story",
    status: "draft",
    publicId: "",
    manageTokenHash: "hash_manage_123",
    buyerName: "Sari Kusuma",
    buyerWhatsapp: "6281234567890",
    priceIdr: 35000,
    paymentProofFileId: "",
    paidAt: "",
    reviewedAt: "",
    rejectReason: "",
    acceptedTermsAt: createdIso,
    draftExpiresAt: new Date(BASE_NOW_MS + 7 * DAY_MS).toISOString(),
    createdAt: createdIso,
    updatedAt: createdIso,
    driveFolderId: "",
    adminPreviewLink: "",
    ...overrides,
  };
}

function makeGift(overrides: Partial<GiftRecord> = {}): GiftRecord {
  return {
    publicId: "",
    orderCode: "TW-ABCD2345",
    customSlug: "",
    contentJson: JSON.stringify({
      meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
      recipient: { name: "Dina", nickname: "Dina" },
    }),
    themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
    passwordHash: "hash_pw",
    passwordSalt: "salt_pw",
    passwordHint: "Bulan lahir",
    activatedAt: "",
    expiresAt: "",
    isSuspended: false,
    viewCount: 0,
    firstViewedAt: "",
    lastViewedAt: "",
    ...overrides,
  };
}

class InMemoryCronRepo implements AdminRepository {
  settings: Record<string, string> = {
    price_idr: "35000",
    active_days: "365",
    draft_days: "7",
    grace_days: "30",
  };
  templates: TemplateRecord[] = [];
  musicTracks: MusicTrackRecord[] = [];
  orders = new Map<string, OrderFullRecord>();
  gifts = new Map<string, GiftRecord>();
  assets = new Map<string, AssetFullRecord>();
  reports = new Map<string, ReportRecord>();
  auditEntries: AuditEntry[] = [];

  updateCalls = 0;
  deleteAssetsCalls = 0;

  seedOrder(order: OrderFullRecord, gift?: GiftRecord): void {
    this.orders.set(order.orderCode, { ...order });
    if (gift) {
      this.gifts.set(gift.orderCode, { ...gift });
    }
  }

  seedAsset(asset: AssetFullRecord): void {
    this.assets.set(asset.assetId, { ...asset });
  }

  readSettingsMap(): Record<string, string> {
    return { ...this.settings };
  }

  listActiveTemplates(): TemplateRecord[] {
    return this.templates.filter((t) => t.isActive);
  }

  listActiveMusicTracks(): MusicTrackRecord[] {
    return this.musicTracks.filter((m) => m.isActive);
  }

  findGiftBySlugOrPublicId(slugOrPid: string): GiftRecord | null {
    const target = slugOrPid.trim().toLowerCase();
    for (const gift of this.gifts.values()) {
      const order = this.orders.get(gift.orderCode);
      if (order?.status === "deleted") {
        continue;
      }
      if (
        (gift.publicId && gift.publicId.toLowerCase() === target) ||
        (gift.customSlug && gift.customSlug.toLowerCase() === target)
      ) {
        return { ...gift };
      }
    }
    return null;
  }

  findOrderByCode(orderCode: string): OrderFullRecord | null {
    const found = this.orders.get(orderCode.trim().toUpperCase());
    return found ? { ...found } : null;
  }

  findPhotoAssetsByOrderCode(orderCode: string): AssetFullRecord[] {
    return this.findAllAssetsByOrderCode(orderCode).filter(
      (a) => a.kind === "photo",
    );
  }

  findAllAssetsByOrderCode(orderCode: string): AssetFullRecord[] {
    const code = orderCode.trim().toUpperCase();
    const out: AssetFullRecord[] = [];
    for (const asset of this.assets.values()) {
      if (asset.orderCode === code) {
        out.push({ ...asset });
      }
    }
    return out;
  }

  findAssetById(assetId: string): AssetFullRecord | null {
    const found = this.assets.get(assetId.trim());
    return found ? { ...found } : null;
  }

  deleteAssetsByOrderCode(orderCode: string): number {
    this.deleteAssetsCalls += 1;
    const code = orderCode.trim().toUpperCase();
    let count = 0;
    for (const [id, asset] of this.assets.entries()) {
      if (asset.orderCode === code) {
        this.assets.delete(id);
        count += 1;
      }
    }
    return count;
  }

  incrementGiftViewCount(): number {
    return 0;
  }

  createOrderWithGift(input: {
    order: OrderFullRecord;
    gift: GiftRecord;
  }): void {
    this.orders.set(input.order.orderCode, { ...input.order });
    this.gifts.set(input.gift.orderCode, { ...input.gift });
  }

  findGiftByOrderCode(orderCode: string): GiftRecord | null {
    const found = this.gifts.get(orderCode.trim().toUpperCase());
    return found ? { ...found } : null;
  }

  findGiftByCustomSlug(slug: string): GiftRecord | null {
    const target = slug.trim().toLowerCase();
    for (const gift of this.gifts.values()) {
      const order = this.orders.get(gift.orderCode);
      if (order?.status === "deleted") {
        continue;
      }
      if (gift.customSlug.toLowerCase() === target) {
        return { ...gift };
      }
    }
    return null;
  }

  updateOrderAndGift(input: {
    orderCode: string;
    orderPatch?: Partial<OrderFullRecord>;
    giftPatch?: Partial<GiftRecord>;
    guard?: {
      allowedStatuses?: readonly string[];
      uniqueCustomSlug?: string;
    };
  }): void {
    this.updateCalls += 1;
    const code = input.orderCode.trim().toUpperCase();
    const order = this.orders.get(code);
    if (!order) {
      throw new Error("Order tidak ditemukan.");
    }
    if (
      input.guard?.allowedStatuses &&
      !input.guard.allowedStatuses.includes(order.status)
    ) {
      throw new Error("CONFLICT_STATUS");
    }
    if (input.orderPatch) {
      this.orders.set(code, {
        ...order,
        ...input.orderPatch,
        orderCode: order.orderCode,
      });
    }
    if (input.giftPatch) {
      const gift = this.gifts.get(code);
      if (!gift) {
        throw new Error("Gift tidak ditemukan.");
      }
      this.gifts.set(code, {
        ...gift,
        ...input.giftPatch,
        orderCode: gift.orderCode,
      });
    }
  }

  addAssetRecord(asset: AssetFullRecord): void {
    this.assets.set(asset.assetId, { ...asset });
  }

  deleteAssetRecord(assetId: string): boolean {
    return this.assets.delete(assetId);
  }

  setOrderDriveFolderId(
    orderCode: string,
    driveFolderId: string,
    updatedAt: string,
  ): void {
    const order = this.orders.get(orderCode);
    if (order) {
      this.orders.set(orderCode, { ...order, driveFolderId, updatedAt });
    }
  }

  recordPaymentProofAndSubmitReview(): void {
    // Tidak dipakai di cron
  }

  appendAuditEntry(entry: AuditEntry): void {
    this.auditEntries.push({ ...entry });
  }

  listAllOrders(): OrderFullRecord[] {
    return Array.from(this.orders.values()).map((o) => ({ ...o }));
  }

  listAllGifts(): GiftRecord[] {
    return Array.from(this.gifts.values()).map((g) => ({ ...g }));
  }

  listAllAssets(): AssetFullRecord[] {
    return Array.from(this.assets.values()).map((a) => ({ ...a }));
  }

  addReportRecord(report: ReportRecord): void {
    this.reports.set(report.reportId, { ...report });
  }

  findReportById(reportId: string): ReportRecord | null {
    return this.reports.get(reportId) ?? null;
  }

  updateReportStatus(reportId: string, status: string): boolean {
    const existing = this.reports.get(reportId);
    if (!existing) {
      return false;
    }
    this.reports.set(reportId, { ...existing, status });
    return true;
  }
}

function makeDriveMock(
  onRemove?: (driveFileId: string) => void,
): {
  drive: Pick<OrderDriveStore, "removeFilePermanently">;
  removedIds: string[];
} {
  const removedIds: string[] = [];
  return {
    removedIds,
    drive: {
      removeFilePermanently: vi.fn((driveFileId: string) => {
        if (onRemove) {
          onRemove(driveFileId);
        }
        removedIds.push(driveFileId);
      }),
    },
  };
}

describe("core/cron-logic", () => {
  it("mengekspor konstanta default batchLimit=50 dan maxDurationMs=270_000", () => {
    expect(DEFAULT_CRON_BATCH_LIMIT).toBe(50);
    expect(DEFAULT_CRON_MAX_DURATION_MS).toBe(270_000);
  });

  it("menjalankan 3 langkah FR-F1 dalam satu eksekusi: (a) hapus draf kedaluwarsa, (b) tandai active kedaluwarsa, (c) hapus expired lewat grace_days sambil melindungi demo & data belum kedaluwarsa", () => {
    const repo = new InMemoryCronRepo();
    const { drive, removedIds } = makeDriveMock();

    // (a1) draft kedaluwarsa -> harus dihapus permanen
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-DRFT2345",
        status: "draft",
        buyerName: "Budi Draf",
        buyerWhatsapp: "628111111111",
        driveFolderId: "drv_fld_d1",
        draftExpiresAt: new Date(BASE_NOW_MS - 60_000).toISOString(),
      }),
      makeGift({ orderCode: "TW-DRFT2345", customSlug: "budi-draf" }),
    );
    repo.seedAsset({
      assetId: "ast_d1",
      orderCode: "TW-DRFT2345",
      kind: "photo",
      driveFileId: "drv_photo_d1",
      mime: "image/jpeg",
      sizeBytes: 1200,
      createdAt: new Date(BASE_NOW_MS - 5 * DAY_MS).toISOString(),
    });

    // (a2) awaiting_payment kedaluwarsa -> harus dihapus permanen
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-AWAT2345",
        status: "awaiting_payment",
        buyerName: "Ani Wait",
        buyerWhatsapp: "628222222222",
        driveFolderId: "drv_fld_a2",
        draftExpiresAt: new Date(BASE_NOW_MS).toISOString(),
      }),
      makeGift({ orderCode: "TW-AWAT2345" }),
    );

    // (a3) draft BELUM kedaluwarsa -> tidak disentuh
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-DRFTKEEP",
        status: "draft",
        draftExpiresAt: new Date(BASE_NOW_MS + 3 * DAY_MS).toISOString(),
      }),
      makeGift({ orderCode: "TW-DRFTKEEP" }),
    );

    // (b1) active dengan expires_at <= now -> ditandai expired
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-ACTEXP23",
        status: "active",
        publicId: "pidactexp234",
      }),
      makeGift({
        orderCode: "TW-ACTEXP23",
        publicId: "pidactexp234",
        expiresAt: new Date(BASE_NOW_MS - 1_000).toISOString(),
      }),
    );

    // (b2) active dengan expires_at > now -> tidak disentuh
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-ACTKEEP2",
        status: "active",
        publicId: "pidactkeep23",
      }),
      makeGift({
        orderCode: "TW-ACTKEEP2",
        publicId: "pidactkeep23",
        expiresAt: new Date(BASE_NOW_MS + 5 * DAY_MS).toISOString(),
      }),
    );

    // (b3) & (c3) Demo orders (TW-DEMO0001 & TW-DEMO0002) tidak pernah dihapus maupun di-expire
    for (const demoCode of DEMO_ORDER_CODES) {
      repo.seedOrder(
        makeOrder({
          orderCode: demoCode,
          status: demoCode === "TW-DEMO0001" ? "active" : "expired",
          publicId: `pid_${demoCode}`,
          driveFolderId: `drv_demo_${demoCode}`,
        }),
        makeGift({
          orderCode: demoCode,
          publicId: `pid_${demoCode}`,
          expiresAt: new Date(BASE_NOW_MS - 90 * DAY_MS).toISOString(),
        }),
      );
    }

    // (c1) expired melewati grace_days (30 hari) -> dihapus permanen + kosongkan PII
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-GRCEXP23",
        status: "expired",
        publicId: "pidgrcexp234",
        buyerName: "Cinta Lama",
        buyerWhatsapp: "628333333333",
        paymentProofFileId: "drv_proof_g1",
        driveFolderId: "drv_fld_g1",
      }),
      makeGift({
        orderCode: "TW-GRCEXP23",
        publicId: "pidgrcexp234",
        customSlug: "cinta-lama",
        expiresAt: new Date(BASE_NOW_MS - 30 * DAY_MS).toISOString(),
      }),
    );
    repo.seedAsset({
      assetId: "ast_g1",
      orderCode: "TW-GRCEXP23",
      kind: "photo",
      driveFileId: "drv_photo_g1",
      mime: "image/jpeg",
      sizeBytes: 2000,
      createdAt: new Date(BASE_NOW_MS - 60 * DAY_MS).toISOString(),
    });
    repo.seedAsset({
      assetId: "ast_gp1",
      orderCode: "TW-GRCEXP23",
      kind: "payment_proof",
      driveFileId: "drv_proof_g1",
      mime: "image/png",
      sizeBytes: 800,
      createdAt: new Date(BASE_NOW_MS - 60 * DAY_MS).toISOString(),
    });

    // (c2) expired masih dalam masa tenggang (< 30 hari) -> TIDAK dihapus
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-GRCKEEP2",
        status: "expired",
        publicId: "pidgrckeep23",
        driveFolderId: "drv_fld_gk1",
      }),
      makeGift({
        orderCode: "TW-GRCKEEP2",
        publicId: "pidgrckeep23",
        expiresAt: new Date(BASE_NOW_MS - 29 * DAY_MS).toISOString(),
      }),
    );

    const report = runDailyMaintenanceCore({
      repo,
      drive,
      nowMs: () => BASE_NOW_MS,
    });

    expect(report.ok).toBe(true);
    expect(report.draftsDeleted).toBe(2);
    expect(report.giftsExpired).toBe(1);
    expect(report.expiredDeleted).toBe(1);
    expect(report.skippedDemo).toBe(2);
    expect(report.processedTotal).toBe(4);
    expect(report.stoppedEarly).toBe(false);
    expect(report.errors).toEqual([]);

    // Verifikasi (a) terhapus permanen + PII kosong
    const drft1 = repo.orders.get("TW-DRFT2345");
    expect(drft1?.status).toBe("deleted");
    expect(drft1?.buyerName).toBe("");
    expect(drft1?.buyerWhatsapp).toBe("");
    expect(drft1?.driveFolderId).toBe("");
    expect(repo.gifts.get("TW-DRFT2345")?.customSlug).toBe("");
    expect(repo.findAllAssetsByOrderCode("TW-DRFT2345")).toHaveLength(0);
    expect(repo.orders.get("TW-AWAT2345")?.status).toBe("deleted");
    expect(repo.orders.get("TW-DRFTKEEP")?.status).toBe("draft");

    // Verifikasi (b) active kedaluwarsa -> expired, belum kedaluwarsa -> tetap active
    expect(repo.orders.get("TW-ACTEXP23")?.status).toBe("expired");
    expect(repo.orders.get("TW-ACTKEEP2")?.status).toBe("active");

    // Verifikasi demo utuh
    expect(repo.orders.get("TW-DEMO0001")?.status).toBe("active");
    expect(repo.orders.get("TW-DEMO0002")?.status).toBe("expired");
    expect(removedIds).not.toContain("drv_demo_TW-DEMO0001");
    expect(removedIds).not.toContain("drv_demo_TW-DEMO0002");

    // Verifikasi (c) expired lewat grace_days -> deleted + Drive terhapus + PII kosong; dalam masa tenggang -> tetap expired
    const grc1 = repo.orders.get("TW-GRCEXP23");
    expect(grc1?.status).toBe("deleted");
    expect(grc1?.buyerName).toBe("");
    expect(grc1?.buyerWhatsapp).toBe("");
    expect(grc1?.paymentProofFileId).toBe("");
    expect(grc1?.publicId).toBe("");
    expect(repo.gifts.get("TW-GRCEXP23")?.contentJson).toBe("");
    expect(repo.findAllAssetsByOrderCode("TW-GRCEXP23")).toHaveLength(0);
    expect(removedIds).toEqual([
      "drv_photo_d1",
      "drv_fld_d1",
      "drv_fld_a2",
      "drv_photo_g1",
      "drv_proof_g1",
      "drv_fld_g1",
    ]);
    expect(repo.orders.get("TW-GRCKEEP2")?.status).toBe("expired");

    // Verifikasi Audit menulis tepat 1 baris ringkasan CRON_DAILY_MAINTENANCE
    expect(repo.auditEntries).toHaveLength(1);
    expect(repo.auditEntries[0].adminEmail).toBe("system-cron");
    expect(repo.auditEntries[0].action).toBe("CRON_DAILY_MAINTENANCE");
    expect(repo.auditEntries[0].orderCode).toBe("");
    const parsedDetail = JSON.parse(repo.auditEntries[0].detail);
    expect(parsedDetail).toMatchObject({
      ok: true,
      draftsDeleted: 2,
      giftsExpired: 1,
      expiredDeleted: 1,
      skippedDemo: 2,
      processedTotal: 4,
      stoppedEarly: false,
    });
  });

  it("menghormati pengaturan grace_days kustom dari Settings dan fallback 30 hari jika tidak valid", () => {
    const repo = new InMemoryCronRepo();
    repo.settings.grace_days = "10";
    const { drive } = makeDriveMock();

    repo.seedOrder(
      makeOrder({
        orderCode: "TW-GRC23456",
        status: "expired",
      }),
      makeGift({
        orderCode: "TW-GRC23456",
        expiresAt: new Date(BASE_NOW_MS - 10 * DAY_MS).toISOString(),
      }),
    );

    const r1 = runDailyMaintenanceCore({
      repo,
      drive,
      nowMs: () => BASE_NOW_MS,
    });
    expect(r1.expiredDeleted).toBe(1);
    expect(repo.orders.get("TW-GRC23456")?.status).toBe("deleted");

    // grace_days invalid -> fallback 30 hari
    repo.settings.grace_days = "bukan-angka";
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-GRC34567",
        status: "expired",
      }),
      makeGift({
        orderCode: "TW-GRC34567",
        expiresAt: new Date(BASE_NOW_MS - 20 * DAY_MS).toISOString(),
      }),
    );
    const r2 = runDailyMaintenanceCore({
      repo,
      drive,
      nowMs: () => BASE_NOW_MS,
    });
    expect(r2.expiredDeleted).toBe(0);
    expect(repo.orders.get("TW-GRC34567")?.status).toBe("expired");
  });

  it("bersifat idempoten: eksekusi ke-2 langsung sesudah eksekusi ke-1 tidak melakukan panggilan Drive/write ulang dan menghasilkan 0 mutasi", () => {
    const repo = new InMemoryCronRepo();
    const { drive } = makeDriveMock();

    repo.seedOrder(
      makeOrder({
        orderCode: "TW-DEMP2345",
        status: "draft",
        driveFolderId: "drv_idem_1",
        draftExpiresAt: new Date(BASE_NOW_MS - 60_000).toISOString(),
      }),
      makeGift({ orderCode: "TW-DEMP2345" }),
    );
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-DEMP3456",
        status: "active",
        publicId: "pididem23456",
      }),
      makeGift({
        orderCode: "TW-DEMP3456",
        publicId: "pididem23456",
        expiresAt: new Date(BASE_NOW_MS - 60_000).toISOString(),
      }),
    );
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-DEMP4567",
        status: "expired",
        driveFolderId: "drv_idem_3",
      }),
      makeGift({
        orderCode: "TW-DEMP4567",
        expiresAt: new Date(BASE_NOW_MS - 45 * DAY_MS).toISOString(),
      }),
    );

    const firstRun = runDailyMaintenanceCore({
      repo,
      drive,
      nowMs: () => BASE_NOW_MS,
    });
    expect(firstRun.draftsDeleted).toBe(1);
    expect(firstRun.giftsExpired).toBe(1);
    expect(firstRun.expiredDeleted).toBe(1);
    expect(firstRun.processedTotal).toBe(3);

    vi.mocked(drive.removeFilePermanently).mockClear();
    repo.updateCalls = 0;
    repo.deleteAssetsCalls = 0;

    const secondRun = runDailyMaintenanceCore({
      repo,
      drive,
      nowMs: () => BASE_NOW_MS + 1_000,
    });

    expect(secondRun.ok).toBe(true);
    expect(secondRun.draftsDeleted).toBe(0);
    expect(secondRun.giftsExpired).toBe(0);
    expect(secondRun.expiredDeleted).toBe(0);
    expect(secondRun.processedTotal).toBe(0);
    expect(secondRun.stoppedEarly).toBe(false);
    expect(secondRun.errors).toEqual([]);
    expect(drive.removeFilePermanently).not.toHaveBeenCalled();
    expect(repo.updateCalls).toBe(0);
    expect(repo.deleteAssetsCalls).toBe(0);
    expect(repo.auditEntries).toHaveLength(2);
  });

  it("memproses batch besar 120 order kedaluwarsa dengan batchLimit=50 dalam 3 run (50, 50, 20) tanpa duplikasi", () => {
    const repo = new InMemoryCronRepo();
    const { drive, removedIds } = makeDriveMock();

    for (let i = 1; i <= 120; i += 1) {
      const code = makeOrderCode(i);
      repo.seedOrder(
        makeOrder({
          orderCode: code,
          status: "expired",
          publicId: `pid${String(i).padStart(9, "0")}`,
          driveFolderId: `drv_fld_${i}`,
        }),
        makeGift({
          orderCode: code,
          publicId: `pid${String(i).padStart(9, "0")}`,
          expiresAt: new Date(BASE_NOW_MS - 40 * DAY_MS).toISOString(),
        }),
      );
    }

    const run1 = runDailyMaintenanceCore({
      repo,
      drive,
      batchLimit: 50,
      nowMs: () => BASE_NOW_MS,
    });
    expect(run1.expiredDeleted).toBe(50);
    expect(run1.processedTotal).toBe(50);
    expect(run1.stoppedEarly).toBe(true);

    const run2 = runDailyMaintenanceCore({
      repo,
      drive,
      batchLimit: 50,
      nowMs: () => BASE_NOW_MS + 10_000,
    });
    expect(run2.expiredDeleted).toBe(50);
    expect(run2.processedTotal).toBe(50);
    expect(run2.stoppedEarly).toBe(true);

    const run3 = runDailyMaintenanceCore({
      repo,
      drive,
      batchLimit: 50,
      nowMs: () => BASE_NOW_MS + 20_000,
    });
    expect(run3.expiredDeleted).toBe(20);
    expect(run3.processedTotal).toBe(20);
    expect(run3.stoppedEarly).toBe(false);

    expect(removedIds).toHaveLength(120);
    expect(new Set(removedIds).size).toBe(120);
    for (let i = 1; i <= 120; i += 1) {
      expect(repo.orders.get(makeOrderCode(i))?.status).toBe("deleted");
    }
    expect(repo.auditEntries).toHaveLength(3);
  });

  it("berhenti aman (stoppedEarly=true) ketika jam mock melewati maxDurationMs setelah 3 item dan tetap menulis Audit", () => {
    const repo = new InMemoryCronRepo();
    let processedDriveCalls = 0;
    const { drive } = makeDriveMock(() => {
      processedDriveCalls += 1;
    });

    for (let i = 1; i <= 10; i += 1) {
      const code = makeOrderCode(i);
      repo.seedOrder(
        makeOrder({
          orderCode: code,
          status: "draft",
          driveFolderId: `drv_time_${i}`,
          draftExpiresAt: new Date(BASE_NOW_MS - DAY_MS).toISOString(),
        }),
        makeGift({ orderCode: code }),
      );
    }

    const report = runDailyMaintenanceCore({
      repo,
      drive,
      maxDurationMs: 270_000,
      nowMs: () =>
        processedDriveCalls >= 3 ? BASE_NOW_MS + 275_000 : BASE_NOW_MS + processedDriveCalls * 1_000,
    });

    expect(report.ok).toBe(true);
    expect(report.draftsDeleted).toBe(3);
    expect(report.processedTotal).toBe(3);
    expect(report.stoppedEarly).toBe(true);
    expect(report.durationMs).toBeGreaterThanOrEqual(270_000);
    expect(repo.auditEntries).toHaveLength(1);
    expect(repo.auditEntries[0].action).toBe("CRON_DAILY_MAINTENANCE");
  });

  it("mengisolasi error per order ke errors[] tanpa mengubah status order gagal menjadi deleted dan tetap melanjutkan batch", () => {
    const repo = new InMemoryCronRepo();
    const { drive } = makeDriveMock((fileId) => {
      if (fileId === "drv_fail_photo") {
        throw new Error("Drive 500 internal error");
      }
    });

    repo.seedOrder(
      makeOrder({
        orderCode: "TW-FAKM2345",
        status: "draft",
        driveFolderId: "drv_fail_fld",
        draftExpiresAt: new Date(BASE_NOW_MS - DAY_MS).toISOString(),
      }),
      makeGift({ orderCode: "TW-FAKM2345" }),
    );
    repo.seedAsset({
      assetId: "ast_fail_1",
      orderCode: "TW-FAKM2345",
      kind: "photo",
      driveFileId: "drv_fail_photo",
      mime: "image/jpeg",
      sizeBytes: 1000,
      createdAt: new Date(BASE_NOW_MS - 8 * DAY_MS).toISOString(),
    });

    repo.seedOrder(
      makeOrder({
        orderCode: "TW-PASS2345",
        status: "draft",
        driveFolderId: "drv_pass_fld",
        draftExpiresAt: new Date(BASE_NOW_MS - DAY_MS).toISOString(),
      }),
      makeGift({ orderCode: "TW-PASS2345" }),
    );

    const report = runDailyMaintenanceCore({
      repo,
      drive,
      nowMs: () => BASE_NOW_MS,
    });

    expect(report.ok).toBe(false);
    expect(report.draftsDeleted).toBe(1);
    expect(report.processedTotal).toBe(1);
    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]).toMatchObject({
      orderCode: "TW-FAKM2345",
      step: "draft_cleanup",
    });
    expect(report.errors[0].message).toContain("Drive 500");

    // Order yang gagal TIDAK ditandai deleted dan asetnya tidak terhapus
    expect(repo.orders.get("TW-FAKM2345")?.status).toBe("draft");
    expect(repo.findAllAssetsByOrderCode("TW-FAKM2345")).toHaveLength(1);

    // Order lain dalam batch tetap selesai
    expect(repo.orders.get("TW-PASS2345")?.status).toBe("deleted");
    expect(repo.auditEntries).toHaveLength(1);
  });
});
