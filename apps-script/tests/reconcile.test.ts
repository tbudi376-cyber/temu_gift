import { describe, expect, it, vi } from "vitest";
import {
  type AdminRepository,
  permanentlyDeleteOrder,
} from "../src/core/admin-actions";
import { runDailyMaintenanceCore } from "../src/core/cron-logic";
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
import {
  type DriveInventoryEntry,
  PROTECTED_ROOT_FOLDER_NAMES,
  findOrphanDriveEntries,
  reconcileOrphanDriveFilesCore,
} from "../src/core/reconcile";

const BASE_NOW_MS = Date.UTC(2026, 11, 1, 3, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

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

function makeAsset(overrides: Partial<AssetFullRecord> = {}): AssetFullRecord {
  return {
    assetId: "ast_1",
    orderCode: "TW-ABCD2345",
    kind: "photo",
    driveFileId: "drv_photo_1",
    mime: "image/jpeg",
    sizeBytes: 1200,
    createdAt: new Date(BASE_NOW_MS - 5 * DAY_MS).toISOString(),
    ...overrides,
  };
}

function createInMemoryRepo(seed?: {
  orders?: OrderFullRecord[];
  gifts?: GiftRecord[];
  assets?: AssetFullRecord[];
  settings?: Record<string, string>;
}) {
  const orders = (seed?.orders ?? []).map((o) => ({ ...o }));
  const gifts = (seed?.gifts ?? []).map((g) => ({ ...g }));
  const assets = (seed?.assets ?? []).map((a) => ({ ...a }));
  const audits: AuditEntry[] = [];
  const settings: Record<string, string> = {
    grace_days: "30",
    ...(seed?.settings ?? {}),
  };

  const repo: AdminRepository = {
    readSettingsMap: () => ({ ...settings }),
    listActiveTemplates: (): TemplateRecord[] => [],
    listActiveMusicTracks: (): MusicTrackRecord[] => [],
    findGiftBySlugOrPublicId: () => null,
    findOrderByCode: (orderCode) => {
      const code = orderCode.trim().toUpperCase();
      return orders.find((o) => o.orderCode === code) ?? null;
    },
    findPhotoAssetsByOrderCode: (orderCode) => {
      const code = orderCode.trim().toUpperCase();
      return assets.filter((a) => a.orderCode === code && a.kind === "photo");
    },
    incrementGiftViewCount: () => 1,
    findGiftByOrderCode: (orderCode) => {
      const code = orderCode.trim().toUpperCase();
      return gifts.find((g) => g.orderCode === code) ?? null;
    },
    findGiftByCustomSlug: () => null,
    findAllAssetsByOrderCode: (orderCode) => {
      const code = orderCode.trim().toUpperCase();
      return assets.filter((a) => a.orderCode === code);
    },
    createOrderWithGift: ({ order, gift }) => {
      orders.push({ ...order });
      gifts.push({ ...gift });
    },
    updateOrderAndGift: (input) => {
      const code = input.orderCode.trim().toUpperCase();
      const order = orders.find((o) => o.orderCode === code);
      if (!order) {
        throw new Error(`Order ${code} tidak ditemukan.`);
      }
      if (
        input.guard?.allowedStatuses &&
        !input.guard.allowedStatuses.includes(order.status)
      ) {
        throw new Error("CONFLICT_STATUS");
      }
      Object.assign(order, input.orderPatch);
      if (input.giftPatch) {
        const gift = gifts.find((g) => g.orderCode === code);
        if (gift) {
          Object.assign(gift, input.giftPatch);
        }
      }
    },
    addAssetRecord: (asset) => {
      assets.push({ ...asset });
    },
    findAssetById: (assetId) => {
      return assets.find((a) => a.assetId === assetId) ?? null;
    },
    deleteAssetRecord: (assetId) => {
      const idx = assets.findIndex((a) => a.assetId === assetId);
      if (idx >= 0) {
        assets.splice(idx, 1);
        return true;
      }
      return false;
    },
    setOrderDriveFolderId: () => {},
    recordPaymentProofAndSubmitReview: () => {},
    deleteAssetsByOrderCode: (orderCode) => {
      const code = orderCode.trim().toUpperCase();
      let deleted = 0;
      for (let i = assets.length - 1; i >= 0; i -= 1) {
        if (assets[i].orderCode === code) {
          assets.splice(i, 1);
          deleted += 1;
        }
      }
      return deleted;
    },
    appendAuditEntry: (entry) => {
      audits.push({ ...entry });
    },
    listAllOrders: () => orders.map((o) => ({ ...o })),
    listAllGifts: () => gifts.map((g) => ({ ...g })),
    listAllAssets: () => assets.map((a) => ({ ...a })),
    addReportRecord: () => {},
    findReportById: (): ReportRecord | null => null,
    updateReportStatus: () => false,
  };

  return { repo, orders, gifts, assets, audits };
}

describe("core/reconcile.ts", () => {
  describe("findOrphanDriveEntries", () => {
    it("tidak menganggap yatim file foto & folder milik order active, draft, in_review, atau expired", () => {
      const orders: OrderFullRecord[] = [
        makeOrder({
          orderCode: "TW-ACTV0001",
          status: "active",
          publicId: "pidactv00001",
          driveFolderId: "fld_actv",
          paymentProofFileId: "prf_actv",
        }),
        makeOrder({
          orderCode: "TW-DRFT0002",
          status: "draft",
          driveFolderId: "fld_drft",
        }),
        makeOrder({
          orderCode: "TW-REVW0003",
          status: "in_review",
          driveFolderId: "fld_revw",
          paymentProofFileId: "prf_revw",
        }),
        makeOrder({
          orderCode: "TW-EXPR0004",
          status: "expired",
          publicId: "pidexpr00004",
          driveFolderId: "fld_expr",
        }),
      ];

      const assets: AssetFullRecord[] = [
        makeAsset({ assetId: "a1", orderCode: "TW-ACTV0001", kind: "photo", driveFileId: "pho_actv" }),
        makeAsset({ assetId: "a2", orderCode: "TW-DRFT0002", kind: "photo", driveFileId: "pho_drft" }),
        makeAsset({ assetId: "a3", orderCode: "TW-REVW0003", kind: "photo", driveFileId: "pho_revw" }),
        makeAsset({ assetId: "a4", orderCode: "TW-EXPR0004", kind: "photo", driveFileId: "pho_expr" }),
      ];

      const driveEntries: DriveInventoryEntry[] = [
        { driveFileId: "fld_actv", name: "TW-ACTV0001", area: "order_folder", orderCodeHint: "TW-ACTV0001" },
        { driveFileId: "pho_actv", name: "1.jpg", area: "order_photo", orderCodeHint: "TW-ACTV0001" },
        { driveFileId: "prf_actv", name: "proof-actv.png", area: "payment_proof" },
        { driveFileId: "fld_drft", name: "TW-DRFT0002", area: "order_folder", orderCodeHint: "TW-DRFT0002" },
        { driveFileId: "pho_drft", name: "2.jpg", area: "order_photo", orderCodeHint: "TW-DRFT0002" },
        { driveFileId: "fld_revw", name: "TW-REVW0003", area: "order_folder", orderCodeHint: "TW-REVW0003" },
        { driveFileId: "pho_revw", name: "3.jpg", area: "order_photo", orderCodeHint: "TW-REVW0003" },
        { driveFileId: "prf_revw", name: "proof-revw.jpg", area: "payment_proof" },
        { driveFileId: "fld_expr", name: "TW-EXPR0004", area: "order_folder", orderCodeHint: "TW-EXPR0004" },
        { driveFileId: "pho_expr", name: "4.jpg", area: "order_photo", orderCodeHint: "TW-EXPR0004" },
      ];

      const diff = findOrphanDriveEntries({ driveEntries, orders, assets });
      expect(diff.totalScanned).toBe(10);
      expect(diff.referencedCount).toBe(10);
      expect(diff.orphanFiles).toEqual([]);
      expect(diff.orphanFolders).toEqual([]);
    });

    it("tidak menganggap yatim bukti bayar yang direferensikan oleh Orders.paymentProofFileId ATAU Assets order non-deleted", () => {
      const orders: OrderFullRecord[] = [
        makeOrder({
          orderCode: "TW-PRFA0001",
          status: "in_review",
          paymentProofFileId: "prf_only_order",
        }),
        makeOrder({
          orderCode: "TW-PRFB0002",
          status: "awaiting_payment",
          paymentProofFileId: "",
        }),
      ];

      const assets: AssetFullRecord[] = [
        makeAsset({
          assetId: "ast_prf_only",
          orderCode: "TW-PRFB0002",
          kind: "payment_proof",
          driveFileId: "prf_only_asset",
        }),
      ];

      const driveEntries: DriveInventoryEntry[] = [
        { driveFileId: "prf_only_order", name: "proof-order.png", area: "payment_proof" },
        { driveFileId: "prf_only_asset", name: "proof-asset.png", area: "payment_proof" },
      ];

      const diff = findOrphanDriveEntries({ driveEntries, orders, assets });
      expect(diff.totalScanned).toBe(2);
      expect(diff.referencedCount).toBe(2);
      expect(diff.orphanFiles).toEqual([]);
      expect(diff.orphanFolders).toEqual([]);
    });

    it("mendeteksi file dan folder milik order status deleted atau tidak ada di Orders/Assets sebagai yatim", () => {
      const orders: OrderFullRecord[] = [
        makeOrder({
          orderCode: "TW-KEEP0001",
          status: "active",
          driveFolderId: "fld_keep",
          paymentProofFileId: "prf_keep",
        }),
        makeOrder({
          orderCode: "TW-DELE0002",
          status: "deleted",
          // Sengaja masih menyisakan ID di order/asset untuk menguji bahwa status deleted tetap dianggap yatim
          driveFolderId: "fld_deleted_leftover",
          paymentProofFileId: "prf_deleted_leftover",
        }),
      ];

      const assets: AssetFullRecord[] = [
        makeAsset({ assetId: "a_keep", orderCode: "TW-KEEP0001", kind: "photo", driveFileId: "pho_keep" }),
        makeAsset({ assetId: "a_del", orderCode: "TW-DELE0002", kind: "photo", driveFileId: "pho_deleted_leftover" }),
        makeAsset({ assetId: "a_ghost", orderCode: "TW-GHST9999", kind: "photo", driveFileId: "pho_ghost_order" }),
      ];

      const driveEntries: DriveInventoryEntry[] = [
        { driveFileId: "fld_keep", name: "TW-KEEP0001", area: "order_folder", orderCodeHint: "TW-KEEP0001" },
        { driveFileId: "pho_keep", name: "keep.jpg", area: "order_photo", orderCodeHint: "TW-KEEP0001" },
        { driveFileId: "prf_keep", name: "proof-keep.jpg", area: "payment_proof" },
        { driveFileId: "fld_deleted_leftover", name: "TW-DELE0002", area: "order_folder", orderCodeHint: "TW-DELE0002" },
        { driveFileId: "pho_deleted_leftover", name: "del.jpg", area: "order_photo", orderCodeHint: "TW-DELE0002" },
        { driveFileId: "prf_deleted_leftover", name: "proof-del.jpg", area: "payment_proof" },
        { driveFileId: "pho_ghost_order", name: "ghost.jpg", area: "order_photo", orderCodeHint: "TW-GHST9999" },
        { driveFileId: "fld_unknown", name: "TW-UNKN0000", area: "order_folder", orderCodeHint: "TW-UNKN0000" },
        { driveFileId: "prf_unknown", name: "proof-unknown.png", area: "payment_proof" },
      ];

      const diff = findOrphanDriveEntries({ driveEntries, orders, assets });
      expect(diff.totalScanned).toBe(9);
      expect(diff.referencedCount).toBe(3);
      expect(diff.orphanFiles.map((e) => e.driveFileId)).toEqual([
        "pho_deleted_leftover",
        "prf_deleted_leftover",
        "pho_ghost_order",
        "prf_unknown",
      ]);
      expect(diff.orphanFolders.map((e) => e.driveFileId)).toEqual([
        "fld_deleted_leftover",
        "fld_unknown",
      ]);
    });

    it("pertahanan berlapis: tidak pernah menargetkan folder inti Temu Waktu Gift, orders, payment-proofs, atau protectedFolderIds", () => {
      expect(PROTECTED_ROOT_FOLDER_NAMES.has("temu waktu gift")).toBe(true);
      expect(PROTECTED_ROOT_FOLDER_NAMES.has("orders")).toBe(true);
      expect(PROTECTED_ROOT_FOLDER_NAMES.has("payment-proofs")).toBe(true);

      const driveEntries: DriveInventoryEntry[] = [
        { driveFileId: "id-root-folder", name: "Temu Waktu Gift", area: "order_folder" },
        { driveFileId: "id-orders-folder", name: "  ORDERS ", area: "order_folder" },
        { driveFileId: "id-proofs-folder", name: "payment-proofs", area: "order_folder" },
        { driveFileId: "id-custom-protected", name: "TW-CUSTOM01", area: "order_folder" },
        { driveFileId: "id-custom-protected", name: "misclassified-file", area: "order_photo" },
        { driveFileId: "id-real-orphan", name: "orphan.jpg", area: "order_photo" },
      ];

      const diff = findOrphanDriveEntries({
        driveEntries,
        orders: [],
        assets: [],
        protectedFolderIds: ["id-custom-protected", "id-root-folder"],
      });

      expect(diff.orphanFolders).toEqual([]);
      expect(diff.orphanFiles.map((e) => e.driveFileId)).toEqual(["id-real-orphan"]);
    });

    it("tidak menandai order_folder sebagai yatim jika driveFolderId kosong/basi tetapi orderCodeHint cocok order non-deleted atau menampung order_photo tereferensi", () => {
      const orders: OrderFullRecord[] = [
        makeOrder({
          orderCode: "TW-BLNK2345",
          status: "active",
          driveFolderId: "",
        }),
        makeOrder({
          orderCode: "TW-STAL2345",
          status: "draft",
          driveFolderId: "fld_old_stale",
        }),
        makeOrder({
          orderCode: "TW-REFR2345",
          status: "in_review",
          driveFolderId: "",
        }),
      ];

      const assets: AssetFullRecord[] = [
        makeAsset({
          assetId: "a_blnk",
          orderCode: "TW-BLNK2345",
          kind: "photo",
          driveFileId: "pho_blank_1",
        }),
        makeAsset({
          assetId: "a_refr",
          orderCode: "TW-REFR2345",
          kind: "photo",
          driveFileId: "pho_ref_child",
        }),
      ];

      const driveEntries: DriveInventoryEntry[] = [
        {
          driveFileId: "fld_blank_id",
          name: "TW-BLNK2345",
          area: "order_folder",
          orderCodeHint: "TW-BLNK2345",
        },
        {
          driveFileId: "pho_blank_1",
          name: "1.jpg",
          area: "order_photo",
          orderCodeHint: "TW-BLNK2345",
          parentFolderId: "fld_blank_id",
        },
        {
          driveFileId: "fld_real_id",
          name: "TW-STAL2345",
          area: "order_folder",
          orderCodeHint: "TW-STAL2345",
        },
        // Folder dengan orderCodeHint berbeda namun menampung foto tereferensi (lewat parentFolderId)
        {
          driveFileId: "fld_mixed_parent",
          name: "TW-MXED2345",
          area: "order_folder",
          orderCodeHint: "TW-MXED2345",
        },
        {
          driveFileId: "pho_ref_child",
          name: "ref.jpg",
          area: "order_photo",
          orderCodeHint: "TW-MXED2345",
          parentFolderId: "fld_mixed_parent",
        },
        // Folder yang benar-benar yatim (tidak ada di Orders dan tidak punya foto tereferensi)
        {
          driveFileId: "fld_true_orphan",
          name: "TW-ORPH2345",
          area: "order_folder",
          orderCodeHint: "TW-ORPH2345",
        },
      ];

      const diff = findOrphanDriveEntries({ driveEntries, orders, assets });
      expect(diff.orphanFiles).toEqual([]);
      expect(diff.orphanFolders.map((e) => e.driveFileId)).toEqual([
        "fld_true_orphan",
      ]);
      expect(diff.referencedCount).toBe(5);
    });
  });

  describe("reconcileOrphanDriveFilesCore", () => {
    it("mode dryRun: true tidak memanggil removeFilePermanently dan menulis Audit RECONCILE_DRIVE_DRY_RUN", () => {
      const { repo, audits } = createInMemoryRepo({
        orders: [
          makeOrder({
            orderCode: "TW-ACTV1001",
            status: "active",
            driveFolderId: "fld_active",
            paymentProofFileId: "prf_active",
          }),
        ],
        assets: [
          makeAsset({ assetId: "a1", orderCode: "TW-ACTV1001", kind: "photo", driveFileId: "pho_active" }),
        ],
      });

      const removeFilePermanently = vi.fn();
      let now = BASE_NOW_MS;
      const report = reconcileOrphanDriveFilesCore(
        {
          repo,
          drive: { removeFilePermanently },
          listDriveInventory: () => [
            { driveFileId: "fld_active", name: "TW-ACTV1001", area: "order_folder" },
            { driveFileId: "pho_active", name: "1.jpg", area: "order_photo" },
            { driveFileId: "prf_active", name: "p.png", area: "payment_proof" },
            { driveFileId: "pho_orphan", name: "orphan.jpg", area: "order_photo" },
            { driveFileId: "fld_orphan", name: "TW-ORPH0001", area: "order_folder" },
          ],
          adminEmail: "admin@temuwaktu.id",
          nowMs: () => {
            now += 5;
            return now;
          },
        },
        { dryRun: true },
      );

      expect(removeFilePermanently).not.toHaveBeenCalled();
      expect(report.ok).toBe(true);
      expect(report.dryRun).toBe(true);
      expect(report.totalScanned).toBe(5);
      expect(report.referencedCount).toBe(3);
      expect(report.orphanFileCount).toBe(1);
      expect(report.orphanFolderCount).toBe(1);
      expect(report.deletedFileCount).toBe(0);
      expect(report.deletedFolderCount).toBe(0);
      expect(report.stoppedEarly).toBe(false);
      expect(report.orphanFiles.map((e) => e.driveFileId)).toEqual(["pho_orphan"]);
      expect(report.orphanFolders.map((e) => e.driveFileId)).toEqual(["fld_orphan"]);

      expect(audits).toHaveLength(1);
      expect(audits[0].action).toBe("RECONCILE_DRIVE_DRY_RUN");
      expect(audits[0].adminEmail).toBe("admin@temuwaktu.id");
      const detail = JSON.parse(audits[0].detail) as Record<string, unknown>;
      expect(detail.orphanFileCount).toBe(1);
      expect(detail.orphanFolderCount).toBe(1);
    });

    it("mode dryRun: false menghapus orphanFiles sebelum orphanFolders, mematuhi batchLimit & maxDurationMs, melindungi folder inti, dan menulis RECONCILE_DRIVE_CLEANUP", () => {
      const { repo, audits } = createInMemoryRepo();
      const removedOrder: string[] = [];
      const removeFilePermanently = vi.fn((id: string) => {
        removedOrder.push(id);
      });

      const inventory: DriveInventoryEntry[] = [
        // Folder inti tersuntik — tidak boleh pernah dihapus
        { driveFileId: "fld_root_core", name: "Temu Waktu Gift", area: "order_folder" },
        { driveFileId: "fld_orders_core", name: "orders", area: "order_folder" },
        { driveFileId: "fld_proofs_core", name: "payment-proofs", area: "order_folder" },
        { driveFileId: "fld_protected_id", name: "TW-PROT0001", area: "order_folder" },
        // Yatim: 2 file + 2 folder
        { driveFileId: "pho_orph_1", name: "1.jpg", area: "order_photo" },
        { driveFileId: "prf_orph_2", name: "proof.png", area: "payment_proof" },
        { driveFileId: "fld_orph_1", name: "TW-ORPH0001", area: "order_folder" },
        { driveFileId: "fld_orph_2", name: "TW-ORPH0002", area: "order_folder" },
      ];

      // 1. Uji batchLimit = 3 (harus hapus 2 file dulu lalu 1 folder, lalu berhenti lebih awal)
      const rBatch = reconcileOrphanDriveFilesCore(
        {
          repo,
          drive: { removeFilePermanently },
          listDriveInventory: () => inventory,
          protectedFolderIds: ["fld_protected_id"],
          nowMs: () => BASE_NOW_MS,
        },
        { dryRun: false, batchLimit: 3 },
      );

      expect(removedOrder).toEqual(["pho_orph_1", "prf_orph_2", "fld_orph_1"]);
      expect(rBatch.ok).toBe(true);
      expect(rBatch.dryRun).toBe(false);
      expect(rBatch.orphanFileCount).toBe(2);
      expect(rBatch.orphanFolderCount).toBe(2);
      expect(rBatch.deletedFileCount).toBe(2);
      expect(rBatch.deletedFolderCount).toBe(1);
      expect(rBatch.stoppedEarly).toBe(true);
      expect(audits).toHaveLength(1);
      expect(audits[0].action).toBe("RECONCILE_DRIVE_CLEANUP");

      // 2. Uji maxDurationMs = 100 dengan clock melompat setelah penghapusan pertama
      removedOrder.length = 0;
      let tick = 0;
      const rTime = reconcileOrphanDriveFilesCore(
        {
          repo,
          drive: { removeFilePermanently },
          listDriveInventory: () => inventory,
          protectedFolderIds: ["fld_protected_id"],
          nowMs: () => {
            tick += 1;
            // Panggilan 1 (startMs) = 0, panggilan 2 (item 1) = 10, panggilan 3 (item 2) = 150 >= 100
            return tick === 1 ? BASE_NOW_MS : tick === 2 ? BASE_NOW_MS + 10 : BASE_NOW_MS + 150;
          },
        },
        { dryRun: false, maxDurationMs: 100, batchLimit: 50 },
      );

      expect(removedOrder).toEqual(["pho_orph_1"]);
      expect(rTime.deletedFileCount).toBe(1);
      expect(rTime.deletedFolderCount).toBe(0);
      expect(rTime.stoppedEarly).toBe(true);
      expect(audits).toHaveLength(2);
      expect(audits[1].action).toBe("RECONCILE_DRIVE_CLEANUP");
    });

    it("setelah permanentlyDeleteOrder + cron selesai, rekonsiliasi menghasilkan orphanFiles: [] dan orphanFolders: [] (AC FR-F1)", () => {
      const expiredDraftIso = new Date(BASE_NOW_MS - 2 * DAY_MS).toISOString();
      const oldExpiredIso = new Date(BASE_NOW_MS - 35 * DAY_MS).toISOString();
      const futureActiveIso = new Date(BASE_NOW_MS + 180 * DAY_MS).toISOString();

      const { repo } = createInMemoryRepo({
        orders: [
          makeOrder({
            orderCode: "TW-ACTV5234",
            status: "active",
            publicId: "pidactv52345",
            driveFolderId: "fld_actv_5",
            paymentProofFileId: "prf_actv_5",
          }),
          makeOrder({
            orderCode: "TW-DRFT5234",
            status: "draft",
            draftExpiresAt: expiredDraftIso,
            driveFolderId: "fld_drft_5",
          }),
          makeOrder({
            orderCode: "TW-EXPR5234",
            status: "expired",
            publicId: "pidexpr52345",
            driveFolderId: "fld_expr_5",
            paymentProofFileId: "prf_expr_5",
          }),
          makeOrder({
            orderCode: "TW-ADMN5234",
            status: "in_review",
            driveFolderId: "fld_admn_5",
            paymentProofFileId: "prf_admn_5",
          }),
        ],
        gifts: [
          makeGift({ orderCode: "TW-ACTV5234", publicId: "pidactv52345", expiresAt: futureActiveIso }),
          makeGift({ orderCode: "TW-DRFT5234" }),
          makeGift({ orderCode: "TW-EXPR5234", publicId: "pidexpr52345", expiresAt: oldExpiredIso }),
          makeGift({ orderCode: "TW-ADMN5234" }),
        ],
        assets: [
          makeAsset({ assetId: "a_actv", orderCode: "TW-ACTV5234", kind: "photo", driveFileId: "pho_actv_5" }),
          makeAsset({ assetId: "a_drft", orderCode: "TW-DRFT5234", kind: "photo", driveFileId: "pho_drft_5" }),
          makeAsset({ assetId: "a_expr", orderCode: "TW-EXPR5234", kind: "photo", driveFileId: "pho_expr_5" }),
          makeAsset({ assetId: "a_admn", orderCode: "TW-ADMN5234", kind: "photo", driveFileId: "pho_admn_5" }),
        ],
      });

      const existingDriveEntries = new Map<string, DriveInventoryEntry>([
        ["fld_actv_5", { driveFileId: "fld_actv_5", name: "TW-ACTV5234", area: "order_folder" }],
        ["pho_actv_5", { driveFileId: "pho_actv_5", name: "a.jpg", area: "order_photo" }],
        ["prf_actv_5", { driveFileId: "prf_actv_5", name: "pa.png", area: "payment_proof" }],
        ["fld_drft_5", { driveFileId: "fld_drft_5", name: "TW-DRFT5234", area: "order_folder" }],
        ["pho_drft_5", { driveFileId: "pho_drft_5", name: "d.jpg", area: "order_photo" }],
        ["fld_expr_5", { driveFileId: "fld_expr_5", name: "TW-EXPR5234", area: "order_folder" }],
        ["pho_expr_5", { driveFileId: "pho_expr_5", name: "e.jpg", area: "order_photo" }],
        ["prf_expr_5", { driveFileId: "prf_expr_5", name: "pe.png", area: "payment_proof" }],
        ["fld_admn_5", { driveFileId: "fld_admn_5", name: "TW-ADMN5234", area: "order_folder" }],
        ["pho_admn_5", { driveFileId: "pho_admn_5", name: "m.jpg", area: "order_photo" }],
        ["prf_admn_5", { driveFileId: "prf_admn_5", name: "pm.png", area: "payment_proof" }],
      ]);

      const drive: Pick<OrderDriveStore, "removeFilePermanently"> = {
        removeFilePermanently: (id) => {
          existingDriveEntries.delete(id);
        },
      };

      // 1. Admin menghapus permanen TW-ADMN5234
      const adminRes = permanentlyDeleteOrder("TW-ADMN5234", {
        repo,
        drive,
        adminEmail: "owner@temuwaktu.id",
        nowMs: () => BASE_NOW_MS,
      });
      expect(adminRes.ok).toBe(true);

      // 2. Cron harian menghapus TW-DRFT5002 & TW-EXPR5003
      const cronRes = runDailyMaintenanceCore({
        repo,
        drive,
        nowMs: () => BASE_NOW_MS,
      });
      expect(cronRes.ok).toBe(true);
      expect(cronRes.draftsDeleted).toBe(1);
      expect(cronRes.expiredDeleted).toBe(1);

      // 3. Rekonsiliasi menghasilkan 0 yatim (hanya aset milik TW-ACTV5001 tersisa)
      const reconcileReport = reconcileOrphanDriveFilesCore(
        {
          repo,
          drive,
          listDriveInventory: () => Array.from(existingDriveEntries.values()),
          nowMs: () => BASE_NOW_MS,
        },
        { dryRun: true },
      );

      expect(reconcileReport.totalScanned).toBe(3);
      expect(reconcileReport.referencedCount).toBe(3);
      expect(reconcileReport.orphanFiles).toEqual([]);
      expect(reconcileReport.orphanFolders).toEqual([]);
    });

    it("tidak menghapus parent order_folder jika penghapusan anak orphanFiles gagal (baik lewat parentFolderId maupun orderCodeHint)", () => {
      const { repo, audits } = createInMemoryRepo();
      const removedIds: string[] = [];
      const removeFilePermanently = vi.fn((id: string) => {
        if (id === "pho_fail_child" || id === "pho_hint_fail") {
          throw new Error(`Drive failure on ${id}`);
        }
        removedIds.push(id);
      });

      const inventory: DriveInventoryEntry[] = [
        {
          driveFileId: "pho_fail_child",
          name: "fail.jpg",
          area: "order_photo",
          orderCodeHint: "TW-FAIL2345",
          parentFolderId: "fld_fail_parent",
        },
        {
          driveFileId: "pho_hint_fail",
          name: "hint-fail.jpg",
          area: "order_photo",
          orderCodeHint: "TW-HFLT2345",
        },
        {
          driveFileId: "pho_ok_child",
          name: "ok.jpg",
          area: "order_photo",
          orderCodeHint: "TW-OKAY2345",
          parentFolderId: "fld_ok_parent",
        },
        {
          driveFileId: "fld_fail_parent",
          name: "TW-FAIL2345",
          area: "order_folder",
          orderCodeHint: "TW-FAIL2345",
        },
        {
          driveFileId: "fld_hint_fail",
          name: "TW-HFLT2345",
          area: "order_folder",
          orderCodeHint: "TW-HFLT2345",
        },
        {
          driveFileId: "fld_ok_parent",
          name: "TW-OKAY2345",
          area: "order_folder",
          orderCodeHint: "TW-OKAY2345",
        },
      ];

      const report = reconcileOrphanDriveFilesCore(
        {
          repo,
          drive: { removeFilePermanently },
          listDriveInventory: () => inventory,
          nowMs: () => BASE_NOW_MS,
        },
        { dryRun: false, batchLimit: 50 },
      );

      expect(removedIds).toEqual(["pho_ok_child", "fld_ok_parent"]);
      expect(removedIds).not.toContain("fld_fail_parent");
      expect(removedIds).not.toContain("fld_hint_fail");
      expect(report.ok).toBe(false);
      expect(report.deletedFileCount).toBe(1);
      expect(report.deletedFolderCount).toBe(1);
      expect(report.errors).toHaveLength(2);
      expect(report.errors.map((e) => e.driveFileId)).toEqual([
        "pho_fail_child",
        "pho_hint_fail",
      ]);
      expect(audits).toHaveLength(1);
      expect(audits[0].action).toBe("RECONCILE_DRIVE_CLEANUP");
    });
  });
});
