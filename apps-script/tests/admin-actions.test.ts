import { describe, expect, it, vi } from "vitest";
import {
  type AdminActionDeps,
  type AdminRepository,
  approveOrder,
  createTestOrder,
  DEMO_ORDER_CODES,
  extendOrder,
  normalizeAdminEmail,
  permanentlyDeleteOrder,
  rejectOrder,
  resolveOrderCodeFromSheetSelection,
  toggleSuspendOrder,
} from "../src/core/admin-actions";
import {
  isValidOrderCode,
  isValidPublicId,
  type RandomBytesFn,
} from "../src/core/codes";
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
import { verifyAdminSignature, verifyManageToken } from "../src/core/tokens";

const TEST_HMAC_SECRET = "rahasia-uji-temu-waktu-fase-3-hmac-min-32";
const TEST_ADMIN_SECRET = "rahasia-uji-temu-waktu-fase-3-admin-min-32";
const BASE_NOW_MS = 1_800_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function createDeterministicRandomBytes(seed = 0x2468ace1): RandomBytesFn {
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

function makeOrder(overrides: Partial<OrderFullRecord> = {}): OrderFullRecord {
  const createdIso = new Date(BASE_NOW_MS - 2 * DAY_MS).toISOString();
  return {
    orderCode: "TW-ABCD2345",
    templateId: "birthday-story",
    status: "in_review",
    publicId: "",
    manageTokenHash: "hash_manage_123",
    buyerName: "Raka Mahendra",
    buyerWhatsapp: "6281234567890",
    priceIdr: 35000,
    paymentProofFileId: "drv_proof_001",
    paidAt: createdIso,
    reviewedAt: "",
    rejectReason: "",
    acceptedTermsAt: createdIso,
    draftExpiresAt: new Date(BASE_NOW_MS + 5 * DAY_MS).toISOString(),
    createdAt: createdIso,
    updatedAt: createdIso,
    driveFolderId: "drv_folder_001",
    adminPreviewLink: "",
    ...overrides,
  };
}

function makeGift(overrides: Partial<GiftRecord> = {}): GiftRecord {
  return {
    publicId: "",
    orderCode: "TW-ABCD2345",
    customSlug: "dina-ulang-tahun",
    contentJson: JSON.stringify({
      meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
      recipient: { name: "Dina", nickname: "Dina" },
    }),
    themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
    passwordHash: "hash_pw_123",
    passwordSalt: "salt_pw_123",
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

class InMemoryAdminRepo implements AdminRepository {
  settings: Record<string, string> = {
    price_idr: "35000",
    active_days: "365",
    draft_days: "7",
    grace_days: "30",
  };
  templates: TemplateRecord[] = [
    {
      id: "birthday-story",
      name: "Birthday Story",
      description: "Template ultah",
      schemaVersion: 1,
      isActive: true,
      sortOrder: 1,
    },
  ];
  musicTracks: MusicTrackRecord[] = [];
  orders = new Map<string, OrderFullRecord>();
  gifts = new Map<string, GiftRecord>();
  assets = new Map<string, AssetFullRecord>();
  reports = new Map<string, ReportRecord>();
  auditEntries: AuditEntry[] = [];

  seedOrder(order: OrderFullRecord, gift?: GiftRecord): void {
    this.orders.set(order.orderCode, { ...order });
    if (gift) {
      this.gifts.set(gift.orderCode, { ...gift });
    }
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

  deleteAssetsByOrderCode(orderCode: string): number {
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

  incrementGiftViewCount(publicId: string, nowIso: string): number {
    for (const gift of this.gifts.values()) {
      if (gift.publicId === publicId) {
        gift.viewCount += 1;
        if (!gift.firstViewedAt) {
          gift.firstViewedAt = nowIso;
        }
        gift.lastViewedAt = nowIso;
        return gift.viewCount;
      }
    }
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
    if (input.guard?.uniqueCustomSlug) {
      const target = input.guard.uniqueCustomSlug.trim().toLowerCase();
      for (const gift of this.gifts.values()) {
        if (gift.orderCode === code) {
          continue;
        }
        const gOrder = this.orders.get(gift.orderCode);
        if (gOrder?.status === "deleted") {
          continue;
        }
        if (
          gift.publicId.toLowerCase() === target ||
          gift.customSlug.toLowerCase() === target
        ) {
          throw new Error("CONFLICT_SLUG");
        }
      }
    }
    if (input.orderPatch) {
      Object.assign(order, input.orderPatch, { orderCode: order.orderCode });
    }
    if (input.giftPatch) {
      const gift = this.gifts.get(code);
      if (!gift) {
        throw new Error("Gift tidak ditemukan.");
      }
      Object.assign(gift, input.giftPatch, { orderCode: gift.orderCode });
    }
  }

  addAssetRecord(asset: AssetFullRecord): void {
    this.assets.set(asset.assetId, { ...asset });
  }

  findAssetById(assetId: string): AssetFullRecord | null {
    const found = this.assets.get(assetId);
    return found ? { ...found } : null;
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
      order.driveFolderId = driveFolderId;
      order.updatedAt = updatedAt;
    }
  }

  recordPaymentProofAndSubmitReview(): void {
    throw new Error("Not used in admin-actions tests");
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
    const found = this.reports.get(reportId);
    return found ? { ...found } : null;
  }

  updateReportStatus(reportId: string, status: string): boolean {
    const found = this.reports.get(reportId);
    if (!found) {
      return false;
    }
    found.status = status;
    return true;
  }
}

function createFixture(overrides?: Partial<AdminActionDeps>) {
  const repo = new InMemoryAdminRepo();
  const deletedDriveIds: string[] = [];
  let nowMs = BASE_NOW_MS;

  const drive: OrderDriveStore = {
    saveOrderPhoto: () => ({ driveFileId: "drv_p", folderId: "drv_f" }),
    savePaymentProof: () => ({ driveFileId: "drv_pp" }),
    removeFilePermanently: (driveFileId: string) => {
      deletedDriveIds.push(driveFileId);
    },
  };

  const deps: AdminActionDeps = {
    repo,
    drive,
    getHmacSecret: () => TEST_HMAC_SECRET,
    getAdminSecret: () => TEST_ADMIN_SECRET,
    siteBaseUrl: "https://gift.temuwaktu.example/",
    randomBytes: createDeterministicRandomBytes(),
    adminEmail: "admin@temuwaktu.example",
    nowMs: () => nowMs,
    ...overrides,
  };

  return {
    repo,
    deps,
    deletedDriveIds,
    setNowMs: (next: number) => {
      nowMs = next;
    },
  };
}

describe("normalizeAdminEmail", () => {
  it("men-trim email valid dan fallback ke admin-unknown bila kosong", () => {
    expect(normalizeAdminEmail("  admin@temuwaktu.id  ")).toBe(
      "admin@temuwaktu.id",
    );
    expect(normalizeAdminEmail("")).toBe("admin-unknown");
    expect(normalizeAdminEmail("   \t\n  ")).toBe("admin-unknown");
  });
});

describe("resolveOrderCodeFromSheetSelection", () => {
  it("menolak baris header dan tab yang tidak didukung", () => {
    const { repo } = createFixture();
    expect(
      resolveOrderCodeFromSheetSelection("Orders", 1, ["order_code"], repo),
    ).toEqual({
      ok: false,
      message: expect.stringContaining("header"),
    });

    expect(
      resolveOrderCodeFromSheetSelection("Settings", 2, ["price_idr", "35000"], repo),
    ).toEqual({
      ok: false,
      message: expect.stringContaining("Orders"),
    });
  });

  it("membaca orderCode dari tab Orders, Gifts, dan Reports", () => {
    const { repo } = createFixture();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-ABCD2345", status: "active", publicId: "pid123456789" }),
      makeGift({ orderCode: "TW-ABCD2345", publicId: "pid123456789" }),
    );

    expect(
      resolveOrderCodeFromSheetSelection("Orders", 2, [" tw-abcd2345 ", "birthday-story"], repo),
    ).toEqual({
      ok: true,
      orderCode: "TW-ABCD2345",
      sourceTab: "Orders",
    });

    expect(
      resolveOrderCodeFromSheetSelection(
        "Gifts",
        3,
        ["pid123456789", " tw-abcd2345 "],
        repo,
      ),
    ).toEqual({
      ok: true,
      orderCode: "TW-ABCD2345",
      sourceTab: "Gifts",
    });

    expect(
      resolveOrderCodeFromSheetSelection(
        "Reports",
        2,
        ["rep_001", "pid123456789", "spam", "", "open"],
        repo,
      ),
    ).toEqual({
      ok: true,
      orderCode: "TW-ABCD2345",
      reportId: "rep_001",
      sourceTab: "Reports",
    });

    expect(
      resolveOrderCodeFromSheetSelection(
        "Reports",
        2,
        ["rep_002", "pid_tidak_ada"],
        repo,
      ),
    ).toEqual({
      ok: false,
      message: expect.any(String),
    });
  });
});

describe("approveOrder", () => {
  it("menyetujui order in_review -> active, menghasilkan publicId 12 char unik (retry saat kolisi), set tanggal aktif & Audit", () => {
    const { repo, deps } = createFixture();
    repo.settings.active_days = "90";

    // Tanam order lain yang sudah memiliki publicId pertama agar approveOrder retry
    const probeOrder = makeOrder({
      orderCode: "TW-PRBE2345",
      status: "in_review",
      rejectReason: "Foto bukti buram sebelumnya",
    });
    repo.seedOrder(probeOrder, makeGift({ orderCode: "TW-PRBE2345" }));

    // Cari tahu publicId pertama yang bakal terbit pada call pertama generatePublicId
    const preFixture = createFixture({
      randomBytes: createDeterministicRandomBytes(),
    });
    preFixture.repo.seedOrder(
      makeOrder({ orderCode: "TW-FRST2345", status: "in_review" }),
      makeGift({ orderCode: "TW-FRST2345" }),
    );
    const firstRes = approveOrder("TW-FRST2345", preFixture.deps);
    expect(firstRes.ok).toBe(true);
    if (!firstRes.ok) return;
    const collidingPublicId = firstRes.data.publicId;

    // Tanam order lain yang sudah memiliki publicId tersebut agar approveOrder retry
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-THDR2345",
        status: "active",
        publicId: collidingPublicId,
      }),
      makeGift({
        orderCode: "TW-THDR2345",
        publicId: collidingPublicId,
      }),
    );

    const updateSpy = vi.spyOn(repo, "updateOrderAndGift");
    const res = approveOrder("TW-PRBE2345", deps);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.status).toBe("active");
    expect(isValidPublicId(res.data.publicId)).toBe(true);
    expect(res.data.publicId).not.toBe(collidingPublicId);
    expect(res.data.activatedAt).toBe(new Date(BASE_NOW_MS).toISOString());
    expect(res.data.expiresAt).toBe(
      new Date(BASE_NOW_MS + 90 * DAY_MS).toISOString(),
    );
    expect(res.data.adminPreviewLink).toContain("/preview/TW-PRBE2345?a=");

    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        orderCode: "TW-PRBE2345",
        guard: expect.objectContaining({ allowedStatuses: ["in_review"] }),
      }),
    );

    const updatedOrder = repo.findOrderByCode("TW-PRBE2345");
    const updatedGift = repo.findGiftByOrderCode("TW-PRBE2345");
    expect(updatedOrder?.status).toBe("active");
    expect(updatedOrder?.publicId).toBe(res.data.publicId);
    expect(updatedOrder?.rejectReason).toBe("");
    expect(updatedOrder?.reviewedAt).toBe(new Date(BASE_NOW_MS).toISOString());
    expect(updatedGift?.publicId).toBe(res.data.publicId);
    expect(updatedGift?.activatedAt).toBe(new Date(BASE_NOW_MS).toISOString());
    expect(updatedGift?.expiresAt).toBe(
      new Date(BASE_NOW_MS + 90 * DAY_MS).toISOString(),
    );

    expect(repo.auditEntries).toHaveLength(1);
    expect(repo.auditEntries[0]).toMatchObject({
      action: "APPROVE_ORDER",
      orderCode: "TW-PRBE2345",
      adminEmail: "admin@temuwaktu.example",
    });
  });

  it("menolak status selain in_review (draft, awaiting_payment, active, expired, rejected, deleted)", () => {
    const statuses = [
      "draft",
      "awaiting_payment",
      "active",
      "expired",
      "rejected",
      "deleted",
    ] as const;

    for (const status of statuses) {
      const { repo, deps } = createFixture();
      repo.seedOrder(
        makeOrder({ orderCode: "TW-ABCD2345", status }),
        makeGift({ orderCode: "TW-ABCD2345" }),
      );
      const res = approveOrder("TW-ABCD2345", deps);
      expect(res.ok).toBe(false);
      expect(repo.findOrderByCode("TW-ABCD2345")?.status).toBe(status);
      expect(repo.auditEntries).toHaveLength(0);
    }
  });
});

describe("rejectOrder", () => {
  it("menolak order in_review -> rejected, menyimpan alasan & reviewedAt, dan mencatat Audit", () => {
    const { repo, deps } = createFixture();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-ABCD2345", status: "in_review" }),
      makeGift({ orderCode: "TW-ABCD2345" }),
    );
    const updateSpy = vi.spyOn(repo, "updateOrderAndGift");

    const res = rejectOrder(
      "TW-ABCD2345",
      "  Nominal transfer belum sesuai total tagihan.  ",
      deps,
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.status).toBe("rejected");
    expect(res.data.rejectReason).toBe(
      "Nominal transfer belum sesuai total tagihan.",
    );
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        guard: { allowedStatuses: ["in_review"] },
      }),
    );
    expect(repo.findOrderByCode("TW-ABCD2345")?.status).toBe("rejected");
    expect(repo.findOrderByCode("TW-ABCD2345")?.rejectReason).toBe(
      "Nominal transfer belum sesuai total tagihan.",
    );
    expect(repo.auditEntries).toHaveLength(1);
    expect(repo.auditEntries[0]).toMatchObject({
      action: "REJECT_ORDER",
      orderCode: "TW-ABCD2345",
    });
  });

  it("menolak alasan kosong, > 300 karakter, berawalan formula (=SUM), dan status bukan in_review", () => {
    const { repo, deps } = createFixture();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-ABCD2345", status: "in_review" }),
      makeGift({ orderCode: "TW-ABCD2345" }),
    );

    expect(rejectOrder("TW-ABCD2345", "   ", deps).ok).toBe(false);
    expect(rejectOrder("TW-ABCD2345", "a".repeat(301), deps).ok).toBe(false);
    expect(rejectOrder("TW-ABCD2345", "=SUM(A1:A2)", deps).ok).toBe(false);
    expect(rejectOrder("TW-ABCD2345", "\t+cmd", deps).ok).toBe(false);

    repo.seedOrder(
      makeOrder({ orderCode: "TW-ACTV2345", status: "active" }),
      makeGift({ orderCode: "TW-ACTV2345" }),
    );
    expect(rejectOrder("TW-ACTV2345", "Alasan sah", deps).ok).toBe(false);
    expect(repo.auditEntries).toHaveLength(0);
  });
});

describe("extendOrder", () => {
  it("memperpanjang order active dari expiresAt yang masih di masa depan", () => {
    const { repo, deps } = createFixture();
    const currentExpires = new Date(BASE_NOW_MS + 10 * DAY_MS).toISOString();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-ABCD2345", status: "active", publicId: "pid123456789" }),
      makeGift({
        orderCode: "TW-ABCD2345",
        publicId: "pid123456789",
        expiresAt: currentExpires,
      }),
    );

    const res = extendOrder("TW-ABCD2345", 30, deps);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const expectedExpires = new Date(BASE_NOW_MS + 40 * DAY_MS).toISOString();
    expect(res.data.status).toBe("active");
    expect(res.data.expiresAt).toBe(expectedExpires);
    expect(repo.findGiftByOrderCode("TW-ABCD2345")?.expiresAt).toBe(
      expectedExpires,
    );
    expect(repo.auditEntries[0]).toMatchObject({
      action: "EXTEND_ORDER",
      orderCode: "TW-ABCD2345",
    });
  });

  it("memperpanjang order expired -> active selama masih dalam grace_days", () => {
    const { repo, deps } = createFixture();
    repo.settings.grace_days = "30";
    // Expired 15 hari lalu (< 30 hari masa tenggang)
    const expiredAt = new Date(BASE_NOW_MS - 15 * DAY_MS).toISOString();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-EXPD2345", status: "expired", publicId: "pid23456789a" }),
      makeGift({
        orderCode: "TW-EXPD2345",
        publicId: "pid23456789a",
        expiresAt: expiredAt,
      }),
    );
    const updateSpy = vi.spyOn(repo, "updateOrderAndGift");

    const res = extendOrder("TW-EXPD2345", 90, deps);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const expectedExpires = new Date(BASE_NOW_MS + 90 * DAY_MS).toISOString();
    expect(res.data.status).toBe("active");
    expect(res.data.expiresAt).toBe(expectedExpires);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        guard: { allowedStatuses: ["expired"] },
      }),
    );
    expect(repo.findOrderByCode("TW-EXPD2345")?.status).toBe("active");

    // Expired tepat 30 hari lalu (= batas masa tenggang grace_days) -> tetap boleh diperpanjang
    const exactGraceExpired = makeOrder({
      orderCode: "TW-GRAC2345",
      status: "expired",
      publicId: "pid3456789ab",
    });
    repo.seedOrder(
      exactGraceExpired,
      makeGift({
        orderCode: "TW-GRAC2345",
        publicId: "pid3456789ab",
        expiresAt: new Date(BASE_NOW_MS - 30 * DAY_MS).toISOString(),
      }),
    );
    expect(extendOrder("TW-GRAC2345", 15, deps).ok).toBe(true);
  });

  it("menolak expired lewat grace_days, status tidak valid, dan extraDays di luar 1..3650", () => {
    const { repo, deps } = createFixture();
    repo.settings.grace_days = "30";

    // Expired 31 hari lalu (> 30 hari grace)
    repo.seedOrder(
      makeOrder({ orderCode: "TW-KATE2345", status: "expired" }),
      makeGift({
        orderCode: "TW-KATE2345",
        expiresAt: new Date(BASE_NOW_MS - 31 * DAY_MS).toISOString(),
      }),
    );
    expect(extendOrder("TW-KATE2345", 30, deps).ok).toBe(false);

    for (const badStatus of ["draft", "in_review", "deleted"] as const) {
      repo.seedOrder(
        makeOrder({ orderCode: "TW-BADS2345", status: badStatus }),
        makeGift({
          orderCode: "TW-BADS2345",
          expiresAt: new Date(BASE_NOW_MS + 5 * DAY_MS).toISOString(),
        }),
      );
      expect(extendOrder("TW-BADS2345", 30, deps).ok).toBe(false);
    }

    repo.seedOrder(
      makeOrder({ orderCode: "TW-ACTV2345", status: "active" }),
      makeGift({
        orderCode: "TW-ACTV2345",
        expiresAt: new Date(BASE_NOW_MS + 5 * DAY_MS).toISOString(),
      }),
    );
    expect(extendOrder("TW-ACTV2345", 0, deps).ok).toBe(false);
    expect(extendOrder("TW-ACTV2345", -10, deps).ok).toBe(false);
    expect(extendOrder("TW-ACTV2345", 1.5, deps).ok).toBe(false);
    expect(extendOrder("TW-ACTV2345", 3651, deps).ok).toBe(false);
    expect(repo.auditEntries).toHaveLength(0);
  });
});

describe("toggleSuspendOrder", () => {
  it("mengubah isSuspended bolak-balik dan menandai report resolved bila ada reportId", () => {
    const { repo, deps } = createFixture();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-ABCD2345", status: "active", publicId: "pid123456789" }),
      makeGift({
        orderCode: "TW-ABCD2345",
        publicId: "pid123456789",
        isSuspended: false,
      }),
    );
    repo.addReportRecord({
      reportId: "rep_001",
      publicId: "pid123456789",
      reason: "Konten tidak pantas",
      note: "Mohon dicek",
      status: "open",
      createdAt: new Date(BASE_NOW_MS).toISOString(),
    });

    const suspendRes = toggleSuspendOrder("TW-ABCD2345", deps, {
      reportId: "rep_001",
    });
    expect(suspendRes.ok).toBe(true);
    if (!suspendRes.ok) return;
    expect(suspendRes.data.isSuspended).toBe(true);
    expect(repo.findGiftByOrderCode("TW-ABCD2345")?.isSuspended).toBe(true);
    expect(repo.findReportById("rep_001")?.status).toBe("resolved");
    expect(repo.auditEntries[0]).toMatchObject({
      action: "SUSPEND_GIFT",
      orderCode: "TW-ABCD2345",
    });
    expect(repo.auditEntries[0].detail).toContain("rep_001");

    const unsuspendRes = toggleSuspendOrder("TW-ABCD2345", deps);
    expect(unsuspendRes.ok).toBe(true);
    if (!unsuspendRes.ok) return;
    expect(unsuspendRes.data.isSuspended).toBe(false);
    expect(repo.findGiftByOrderCode("TW-ABCD2345")?.isSuspended).toBe(false);
    expect(repo.auditEntries[1]).toMatchObject({
      action: "UNSUSPEND_GIFT",
      orderCode: "TW-ABCD2345",
    });
  });

  it("menolak order berstatus deleted", () => {
    const { repo, deps } = createFixture();
    repo.seedOrder(
      makeOrder({ orderCode: "TW-DEKT2345", status: "deleted" }),
      makeGift({ orderCode: "TW-DEKT2345" }),
    );
    expect(toggleSuspendOrder("TW-DEKT2345", deps).ok).toBe(false);
    expect(repo.auditEntries).toHaveLength(0);
  });
});

describe("permanentlyDeleteOrder", () => {
  it("menghapus semua file (photo, payment_proof, paymentProofFileId) sebelum driveFolderId, menghapus Assets, membersihkan PII/konten, dan menulis Audit", () => {
    const { repo, deps, deletedDriveIds } = createFixture();
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-DEKM2345",
        status: "expired",
        publicId: "pid123456789",
        paymentProofFileId: "drv_proof_999",
        driveFolderId: "drv_folder_999",
        adminPreviewLink: "https://gift.temuwaktu.example/preview/TW-DEKM2345?a=sig",
      }),
      makeGift({
        orderCode: "TW-DEKM2345",
        publicId: "pid123456789",
        customSlug: "kenangan-dina",
        isSuspended: true,
      }),
    );
    repo.addAssetRecord({
      assetId: "ast_photo_1",
      orderCode: "TW-DEKM2345",
      kind: "photo",
      driveFileId: "drv_photo_1",
      mime: "image/jpeg",
      sizeBytes: 12000,
      createdAt: new Date(BASE_NOW_MS).toISOString(),
    });
    repo.addAssetRecord({
      assetId: "ast_proof_1",
      orderCode: "TW-DEKM2345",
      kind: "payment_proof",
      driveFileId: "drv_proof_999", // sama dengan order.paymentProofFileId -> harus dideduplikasi
      mime: "image/png",
      sizeBytes: 8000,
      createdAt: new Date(BASE_NOW_MS).toISOString(),
    });

    const res = permanentlyDeleteOrder("TW-DEKM2345", deps, {
      reason: "Masa tenggang berakhir",
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Folder harus dihapus PALING AKHIR setelah seluruh file
    expect(deletedDriveIds).toHaveLength(3);
    expect(deletedDriveIds.slice(0, 2).sort()).toEqual([
      "drv_photo_1",
      "drv_proof_999",
    ]);
    expect(deletedDriveIds[2]).toBe("drv_folder_999");

    // Assets terhapus
    expect(repo.findAllAssetsByOrderCode("TW-DEKM2345")).toHaveLength(0);

    // Orders dikosongkan PII & disisakan baris minimal
    const orderAfter = repo.findOrderByCode("TW-DEKM2345");
    expect(orderAfter).toMatchObject({
      orderCode: "TW-DEKM2345",
      templateId: "birthday-story",
      status: "deleted",
      manageTokenHash: "",
      buyerName: "",
      buyerWhatsapp: "",
      paymentProofFileId: "",
      rejectReason: "",
      publicId: "",
      driveFolderId: "",
      adminPreviewLink: "",
      updatedAt: new Date(BASE_NOW_MS).toISOString(),
    });
    expect(orderAfter?.createdAt).toBeTruthy();

    // Gifts dikosongkan konten & password
    const giftAfter = repo.findGiftByOrderCode("TW-DEKM2345");
    expect(giftAfter).toMatchObject({
      orderCode: "TW-DEKM2345",
      publicId: "",
      customSlug: "",
      contentJson: "",
      themeJson: "",
      passwordHash: "",
      passwordSalt: "",
      passwordHint: "",
      isSuspended: false,
    });

    expect(repo.auditEntries).toHaveLength(1);
    expect(repo.auditEntries[0]).toMatchObject({
      action: "DELETE_ORDER_PERMANENT",
      orderCode: "TW-DEKM2345",
    });
  });

  it("tetap melanjutkan penghapusan bila Drive mengembalikan error 404 (file sudah hilang)", () => {
    const { repo, deps } = createFixture({
      drive: {
        removeFilePermanently: () => {
          throw new Error("File not found: 404");
        },
      },
    });
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-MKSS2345",
        status: "expired",
        paymentProofFileId: "drv_missing_proof",
        driveFolderId: "drv_missing_folder",
      }),
      makeGift({ orderCode: "TW-MKSS2345" }),
    );
    const res = permanentlyDeleteOrder("TW-MKSS2345", deps);
    expect(res.ok).toBe(true);
    expect(repo.findOrderByCode("TW-MKSS2345")?.status).toBe("deleted");
  });

  it("membatalkan sebelum mengubah Sheet atau menghapus Assets jika removeFilePermanently gagal non-404", () => {
    const { repo, deps } = createFixture({
      drive: {
        removeFilePermanently: (id: string) => {
          if (id === "drv_photo_1") {
            throw new Error("500 Internal Drive Error");
          }
        },
      },
    });
    repo.seedOrder(
      makeOrder({
        orderCode: "TW-FAKM2345",
        status: "active",
        driveFolderId: "drv_folder_fail",
      }),
      makeGift({ orderCode: "TW-FAKM2345" }),
    );
    repo.addAssetRecord({
      assetId: "ast_photo_fail",
      orderCode: "TW-FAKM2345",
      kind: "photo",
      driveFileId: "drv_photo_1",
      mime: "image/jpeg",
      sizeBytes: 5000,
      createdAt: new Date(BASE_NOW_MS).toISOString(),
    });

    const res = permanentlyDeleteOrder("TW-FAKM2345", deps);
    expect(res.ok).toBe(false);
    expect(repo.findOrderByCode("TW-FAKM2345")?.status).toBe("active");
    expect(repo.findOrderByCode("TW-FAKM2345")?.buyerName).toBe("Raka Mahendra");
    expect(repo.findAllAssetsByOrderCode("TW-FAKM2345")).toHaveLength(1);
    expect(repo.auditEntries).toHaveLength(0);
  });

  it("menolak order berstatus deleted, kode demo TW-DEMO0001/TW-DEMO0002, serta menghormati skipAudit", () => {
    const { repo, deps } = createFixture();
    expect(DEMO_ORDER_CODES.has("TW-DEMO0001")).toBe(true);
    expect(DEMO_ORDER_CODES.has("TW-DEMO0002")).toBe(true);

    repo.seedOrder(
      makeOrder({ orderCode: "TW-DEMO0001", status: "active" }),
      makeGift({ orderCode: "TW-DEMO0001" }),
    );
    expect(permanentlyDeleteOrder("TW-DEMO0001", deps).ok).toBe(false);
    expect(permanentlyDeleteOrder("TW-DEMO0002", deps).ok).toBe(false);

    repo.seedOrder(
      makeOrder({ orderCode: "TW-DKNE2345", status: "deleted" }),
      makeGift({ orderCode: "TW-DKNE2345" }),
    );
    expect(permanentlyDeleteOrder("TW-DKNE2345", deps).ok).toBe(false);

    repo.seedOrder(
      makeOrder({
        orderCode: "TW-CRKN2345",
        status: "draft",
        paymentProofFileId: "",
        driveFolderId: "",
      }),
      makeGift({ orderCode: "TW-CRKN2345" }),
    );
    const cronRes = permanentlyDeleteOrder("TW-CRKN2345", deps, {
      skipAudit: true,
    });
    expect(cronRes.ok).toBe(true);
    expect(repo.auditEntries).toHaveLength(0);
  });
});

describe("createTestOrder", () => {
  it("membuat order draft uji internal dengan priceIdr 0, manageToken valid, link admin, dan Audit", () => {
    const { repo, deps } = createFixture();
    const res = createTestOrder(deps);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(isValidOrderCode(res.data.orderCode)).toBe(true);
    expect(res.data.manageToken.length).toBeGreaterThan(20);
    expect(res.data.manageLink).toBe(
      `https://gift.temuwaktu.example/kelola/${res.data.orderCode}?t=${encodeURIComponent(res.data.manageToken)}`,
    );
    expect(res.data.adminPreviewLink).toContain(
      `https://gift.temuwaktu.example/preview/${res.data.orderCode}?a=`,
    );
    expect(res.data.adminManageLink).toContain(
      `https://gift.temuwaktu.example/kelola/${res.data.orderCode}?a=`,
    );

    const previewSig = res.data.adminPreviewLink.split("?a=")[1];
    expect(
      verifyAdminSignature(TEST_ADMIN_SECRET, res.data.orderCode, decodeURIComponent(previewSig)),
    ).toBe(true);

    const order = repo.findOrderByCode(res.data.orderCode);
    expect(order).toMatchObject({
      orderCode: res.data.orderCode,
      templateId: "birthday-story",
      status: "draft",
      priceIdr: 0,
      buyerName: "Uji Internal Admin",
    });
    expect(
      verifyManageToken(TEST_HMAC_SECRET, res.data.manageToken, order!.manageTokenHash),
    ).toBe(true);

    expect(repo.auditEntries).toHaveLength(1);
    expect(repo.auditEntries[0]).toMatchObject({
      action: "CREATE_TEST_ORDER",
      orderCode: res.data.orderCode,
    });
  });

  it("tetap aman saat ADMIN_SECRET belum disetel, menolak templateId tidak valid, dan menormalkan siteBaseUrl tidak aman", () => {
    const { deps } = createFixture({
      siteBaseUrl: "javascript:alert(1)",
      getAdminSecret: () => {
        throw new Error("ADMIN_SECRET not set");
      },
    });
    const res = createTestOrder(deps);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.manageLink.startsWith(`/kelola/${res.data.orderCode}?t=`)).toBe(true);
    expect(res.data.adminPreviewLink).toBe("");
    expect(res.data.adminManageLink).toBe("");

    expect(createTestOrder(deps, { templateId: "unknown-tpl" }).ok).toBe(false);
  });

  it("membuat order uji dengan contentJson default sesuai templateId untuk anniversary dan greeting-lite", () => {
    const { repo, deps } = createFixture();

    const annivRes = createTestOrder(deps, { templateId: "anniversary" });
    expect(annivRes.ok).toBe(true);
    if (annivRes.ok) {
      expect(annivRes.data.templateId).toBe("anniversary");
      const annivGift = repo.findGiftByOrderCode(annivRes.data.orderCode)!;
      const annivContent = JSON.parse(annivGift.contentJson);
      expect(annivContent.meta.templateId).toBe("anniversary");
      expect(annivContent.scenes.timeline.items).toEqual([]);
      expect(annivContent.scenes.interactive.enabled).toBe(false);
    }

    const greetRes = createTestOrder(deps, { templateId: "greeting-lite" });
    expect(greetRes.ok).toBe(true);
    if (greetRes.ok) {
      expect(greetRes.data.templateId).toBe("greeting-lite");
      const greetGift = repo.findGiftByOrderCode(greetRes.data.orderCode)!;
      const greetContent = JSON.parse(greetGift.contentJson);
      expect(greetContent.meta.templateId).toBe("greeting-lite");
      expect(greetContent.scenes.occasion).toBe("ulang_tahun");
      expect(greetContent.scenes.photos.enabled).toBe(false);
    }
  });
});
