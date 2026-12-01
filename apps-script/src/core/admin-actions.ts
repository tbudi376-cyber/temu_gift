import {
  generateOrderCode,
  generatePublicId,
  generateRandomToken,
  isValidOrderCode,
  type RandomBytesFn,
} from "./codes";
import {
  type AssetFullRecord,
  type AuditEntry,
  DEFAULT_THEME,
  type GiftRecord,
  type OrderFullRecord,
  parsePositiveIntSetting,
  readValidatedHmacSecret,
  type ReportRecord,
} from "./handlers";
import { type OrderDriveStore, type OrderRepository } from "./order-handlers";
import {
  createDefaultBirthdayStoryDraftContent,
  hasFormulaTriggerPrefix,
  isOrderableTemplateId,
  type OrderableTemplateId,
} from "./order-validation";
import { canTransition, isOrderStatus, type OrderStatus } from "./status";
import {
  assertValidAdminSecret,
  buildAdminManageLink,
  buildAdminPreviewLink,
  createAdminSignature,
  hashManageToken,
  normalizeSiteBaseUrl,
} from "./tokens";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_ACTIVE_DAYS = 365;
const DEFAULT_DRAFT_DAYS = 7;
const DEFAULT_GRACE_DAYS = 30;
const MAX_EXTEND_DAYS = 3650;
const MAX_REJECT_REASON_LENGTH = 300;
const MAX_ID_ATTEMPTS = 16;

export const DEMO_ORDER_CODES: ReadonlySet<string> = new Set([
  "TW-DEMO0001",
  "TW-DEMO0002",
]);

export interface AdminRepository extends OrderRepository {
  findAllAssetsByOrderCode(orderCode: string): AssetFullRecord[];
  deleteAssetsByOrderCode(orderCode: string): number;
  appendAuditEntry(entry: AuditEntry): void;
  listAllOrders(): OrderFullRecord[];
  listAllGifts(): GiftRecord[];
  listAllAssets(): AssetFullRecord[];
  addReportRecord(report: ReportRecord): void;
  findReportById(reportId: string): ReportRecord | null;
  updateReportStatus(reportId: string, status: string): boolean;
}

export interface AdminActionDeps {
  repo: AdminRepository;
  drive: Pick<OrderDriveStore, "removeFilePermanently">;
  getHmacSecret?: () => string;
  getAdminSecret?: () => string;
  siteBaseUrl?: string;
  randomBytes?: RandomBytesFn;
  adminEmail?: string;
  nowMs?: () => number;
}

export type AdminActionErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "FORBIDDEN"
  | "EXPIRED"
  | "INTERNAL";

export type AdminActionResult<T> =
  | { ok: true; data: T; message: string }
  | { ok: false; code: AdminActionErrorCode; message: string };

export type SheetSelectionResult =
  | {
      ok: true;
      orderCode: string;
      reportId?: string;
      sourceTab: "Orders" | "Gifts" | "Reports";
    }
  | { ok: false; message: string };

export interface ApproveOrderData {
  orderCode: string;
  status: "active";
  publicId: string;
  activatedAt: string;
  expiresAt: string;
  reviewedAt: string;
  adminPreviewLink: string;
}

export interface RejectOrderData {
  orderCode: string;
  status: "rejected";
  rejectReason: string;
  reviewedAt: string;
}

export interface ExtendOrderData {
  orderCode: string;
  status: "active";
  previousStatus: OrderStatus;
  extraDays: number;
  expiresAt: string;
}

export interface ToggleSuspendOrderData {
  orderCode: string;
  isSuspended: boolean;
  reportId?: string;
  reportResolved?: boolean;
}

export interface PermanentlyDeleteOrderData {
  orderCode: string;
  status: "deleted";
  deletedDriveCount: number;
  deletedAssetRows: number;
}

export interface CreateTestOrderData {
  orderCode: string;
  manageToken: string;
  manageLink: string;
  adminPreviewLink: string;
  adminManageLink: string;
  templateId: OrderableTemplateId;
  draftExpiresAt: string;
}

/**
 * Menormalkan email admin aktif; mengembalikan "admin-unknown" bila kosong.
 */
export function normalizeAdminEmail(raw?: string | null): string {
  if (typeof raw !== "string") {
    return "admin-unknown";
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : "admin-unknown";
}

function cellToTrimmedString(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  return String(value).trim();
}

function normalizeOrderCodeInput(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toUpperCase() : "";
}

function fail<T>(
  code: AdminActionErrorCode,
  message: string,
): AdminActionResult<T> {
  return { ok: false, code, message };
}

function validateMutableOrderCode<T>(
  rawOrderCode: string,
  demoMessage: string,
): { ok: true; code: string } | { ok: false; result: AdminActionResult<T> } {
  const code = normalizeOrderCodeInput(rawOrderCode);
  if (DEMO_ORDER_CODES.has(code)) {
    return { ok: false, result: fail("FORBIDDEN", demoMessage) };
  }
  if (!isValidOrderCode(code)) {
    return {
      ok: false,
      result: fail("INVALID_INPUT", "Format kode order tidak valid."),
    };
  }
  return { ok: true, code };
}

function resolveNowMs(deps: AdminActionDeps): number {
  return deps.nowMs ? deps.nowMs() : Date.now();
}

function readOptionalAdminSecret(deps: AdminActionDeps): string | null {
  if (typeof deps.getAdminSecret !== "function") {
    return null;
  }
  try {
    const secret = deps.getAdminSecret();
    assertValidAdminSecret(secret);
    return secret;
  } catch {
    return null;
  }
}

function buildOptionalAdminLinks(
  deps: AdminActionDeps,
  orderCode: string,
): { adminPreviewLink: string; adminManageLink: string } {
  const adminSecret = readOptionalAdminSecret(deps);
  if (adminSecret === null) {
    return { adminPreviewLink: "", adminManageLink: "" };
  }
  const sig = createAdminSignature(adminSecret, orderCode);
  const baseUrl = deps.siteBaseUrl ?? "";
  return {
    adminPreviewLink: buildAdminPreviewLink(baseUrl, orderCode, sig),
    adminManageLink: buildAdminManageLink(baseUrl, orderCode, sig),
  };
}

function recordAudit(
  deps: AdminActionDeps,
  input: {
    nowIso: string;
    action: string;
    orderCode: string;
    detail: Record<string, unknown>;
    actorLabel?: string;
  },
): void {
  const actor =
    typeof input.actorLabel === "string" && input.actorLabel.trim().length > 0
      ? input.actorLabel.trim()
      : normalizeAdminEmail(deps.adminEmail);
  deps.repo.appendAuditEntry({
    timestamp: input.nowIso,
    adminEmail: actor,
    action: input.action,
    orderCode: input.orderCode,
    detail: JSON.stringify(input.detail),
  });
}

function isDriveNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b404\b|not\s*found|notFound/i.test(msg);
}

function removeDriveIdSafely(
  drive: Pick<OrderDriveStore, "removeFilePermanently">,
  driveId: string,
): void {
  try {
    drive.removeFilePermanently(driveId);
  } catch (err) {
    if (isDriveNotFoundError(err)) {
      return;
    }
    throw err;
  }
}

/**
 * Mengambil kode order (dan reportId bila dari tab Reports) dari baris yang dipilih di Sheet.
 */
export function resolveOrderCodeFromSheetSelection(
  sheetName: string,
  rowNumber: number,
  rowValues: readonly unknown[],
  repo: Pick<AdminRepository, "findGiftBySlugOrPublicId">,
): SheetSelectionResult {
  if (!Number.isInteger(rowNumber) || rowNumber <= 1) {
    return {
      ok: false,
      message: "Pilih baris data order terlebih dahulu (bukan baris header).",
    };
  }

  const tab = cellToTrimmedString(sheetName);
  if (tab === "Orders") {
    const orderCode = cellToTrimmedString(rowValues[0]).toUpperCase();
    if (!orderCode) {
      return {
        ok: false,
        message: "Kolom order_code pada baris Orders terpilih masih kosong.",
      };
    }
    return { ok: true, orderCode, sourceTab: "Orders" };
  }

  if (tab === "Gifts") {
    const orderCode = cellToTrimmedString(rowValues[1]).toUpperCase();
    if (!orderCode) {
      return {
        ok: false,
        message: "Kolom order_code pada baris Gifts terpilih masih kosong.",
      };
    }
    return { ok: true, orderCode, sourceTab: "Gifts" };
  }

  if (tab === "Reports") {
    const reportId = cellToTrimmedString(rowValues[0]);
    const publicId = cellToTrimmedString(rowValues[1]);
    if (!publicId) {
      return {
        ok: false,
        message: "Kolom public_id pada baris Reports terpilih masih kosong.",
      };
    }
    const gift = repo.findGiftBySlugOrPublicId(publicId);
    const orderCode = gift ? gift.orderCode.trim().toUpperCase() : "";
    if (!orderCode) {
      return {
        ok: false,
        message: `Gift dengan public_id "${publicId}" tidak ditemukan atau sudah dihapus.`,
      };
    }
    return {
      ok: true,
      orderCode,
      ...(reportId ? { reportId } : {}),
      sourceTab: "Reports",
    };
  }

  return {
    ok: false,
    message: "Aksi ini hanya dapat dijalankan dari tab Orders, Gifts, atau Reports.",
  };
}

/**
 * Menyetujui order berstatus `in_review` -> `active`, menerbitkan `public_id` unik 12 karakter,
 * mengisi tanggal aktif & kedaluwarsa, serta mencatat Audit.
 */
export function approveOrder(
  orderCode: string,
  deps: AdminActionDeps,
): AdminActionResult<ApproveOrderData> {
  const checked = validateMutableOrderCode<ApproveOrderData>(
    orderCode,
    "Order demo tidak dapat dimodifikasi melalui aksi persetujuan.",
  );
  if (!checked.ok) {
    return checked.result;
  }
  const code = checked.code;

  if (typeof deps.randomBytes !== "function") {
    return fail("INTERNAL", "Sumber byte acak belum tersedia.");
  }

  const order = deps.repo.findOrderByCode(code);
  if (!order) {
    return fail("NOT_FOUND", `Order ${code} tidak ditemukan.`);
  }

  if (
    order.status !== "in_review" ||
    !isOrderStatus(order.status) ||
    !canTransition(order.status, "active")
  ) {
    return fail(
      "INVALID_STATUS",
      `Order ${code} berstatus "${order.status}". Hanya order berstatus "in_review" yang dapat disetujui.`,
    );
  }

  const gift = deps.repo.findGiftByOrderCode(code);
  if (!gift) {
    return fail("NOT_FOUND", `Data gift untuk order ${code} tidak ditemukan.`);
  }

  const settings = deps.repo.readSettingsMap();
  const activeDays = parsePositiveIntSetting(
    settings.active_days,
    DEFAULT_ACTIVE_DAYS,
  );
  const nowMs = resolveNowMs(deps);
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + activeDays * DAY_MS).toISOString();

  const existingPreviewLink = order.adminPreviewLink.trim();
  const resolvedPreviewLink =
    existingPreviewLink.length > 0
      ? existingPreviewLink
      : buildOptionalAdminLinks(deps, code).adminPreviewLink;

  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
    const candidatePid = generatePublicId(deps.randomBytes, 12);
    if (deps.repo.findGiftBySlugOrPublicId(candidatePid) !== null) {
      continue;
    }

    try {
      deps.repo.updateOrderAndGift({
        orderCode: code,
        orderPatch: {
          status: "active",
          publicId: candidatePid,
          reviewedAt: nowIso,
          rejectReason: "",
          updatedAt: nowIso,
          ...(resolvedPreviewLink.length > 0
            ? { adminPreviewLink: resolvedPreviewLink }
            : {}),
        },
        giftPatch: {
          publicId: candidatePid,
          activatedAt: nowIso,
          expiresAt,
        },
        guard: {
          allowedStatuses: [order.status],
          uniqueCustomSlug: candidatePid,
        },
      });
    } catch (err) {
      if (err instanceof Error && err.message === "CONFLICT_SLUG") {
        continue;
      }
      if (err instanceof Error && err.message === "CONFLICT_STATUS") {
        return fail(
          "INVALID_STATUS",
          `Status order ${code} berubah saat diproses. Muat ulang dan coba lagi.`,
        );
      }
      throw err;
    }

    recordAudit(deps, {
      nowIso,
      action: "APPROVE_ORDER",
      orderCode: code,
      detail: { publicId: candidatePid, activeDays, expiresAt },
    });

    return {
      ok: true,
      data: {
        orderCode: code,
        status: "active",
        publicId: candidatePid,
        activatedAt: nowIso,
        expiresAt,
        reviewedAt: nowIso,
        adminPreviewLink: resolvedPreviewLink,
      },
      message: `Order ${code} disetujui dan aktif hingga ${expiresAt}.`,
    };
  }

  return fail(
    "INTERNAL",
    "Gagal membuat public_id unik setelah beberapa percobaan. Silakan coba lagi.",
  );
}

/**
 * Menolak order berstatus `in_review` -> `rejected` dengan alasan wajib 1..300 karakter.
 */
export function rejectOrder(
  orderCode: string,
  reason: string,
  deps: AdminActionDeps,
): AdminActionResult<RejectOrderData> {
  const checked = validateMutableOrderCode<RejectOrderData>(
    orderCode,
    "Order demo tidak dapat ditolak.",
  );
  if (!checked.ok) {
    return checked.result;
  }
  const code = checked.code;

  if (typeof reason !== "string") {
    return fail("INVALID_INPUT", "Alasan penolakan harus berupa teks.");
  }
  if (hasFormulaTriggerPrefix(reason)) {
    return fail(
      "INVALID_INPUT",
      "Alasan penolakan tidak boleh diawali karakter khusus (=, +, -, @).",
    );
  }
  const trimmedReason = reason.trim();
  if (trimmedReason.length === 0) {
    return fail("INVALID_INPUT", "Alasan penolakan wajib diisi.");
  }
  if (trimmedReason.length > MAX_REJECT_REASON_LENGTH) {
    return fail(
      "INVALID_INPUT",
      `Alasan penolakan maksimal ${MAX_REJECT_REASON_LENGTH} karakter.`,
    );
  }

  const order = deps.repo.findOrderByCode(code);
  if (!order) {
    return fail("NOT_FOUND", `Order ${code} tidak ditemukan.`);
  }

  if (
    order.status !== "in_review" ||
    !isOrderStatus(order.status) ||
    !canTransition(order.status, "rejected")
  ) {
    return fail(
      "INVALID_STATUS",
      `Order ${code} berstatus "${order.status}". Hanya order berstatus "in_review" yang dapat ditolak.`,
    );
  }

  const nowIso = new Date(resolveNowMs(deps)).toISOString();
  try {
    deps.repo.updateOrderAndGift({
      orderCode: code,
      orderPatch: {
        status: "rejected",
        rejectReason: trimmedReason,
        reviewedAt: nowIso,
        updatedAt: nowIso,
      },
      guard: {
        allowedStatuses: [order.status],
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CONFLICT_STATUS") {
      return fail(
        "INVALID_STATUS",
        `Status order ${code} berubah saat diproses. Muat ulang dan coba lagi.`,
      );
    }
    throw err;
  }

  recordAudit(deps, {
    nowIso,
    action: "REJECT_ORDER",
    orderCode: code,
    detail: { reason: trimmedReason },
  });

  return {
    ok: true,
    data: {
      orderCode: code,
      status: "rejected",
      rejectReason: trimmedReason,
      reviewedAt: nowIso,
    },
    message: `Order ${code} ditolak dan pembeli dapat memperbaiki lalu mengirim ulang.`,
  };
}

/**
 * Memperpanjang masa aktif gift berstatus `active` atau `expired` (selama masih dalam `grace_days`).
 */
export function extendOrder(
  orderCode: string,
  extraDays: number,
  deps: AdminActionDeps,
): AdminActionResult<ExtendOrderData> {
  const checked = validateMutableOrderCode<ExtendOrderData>(
    orderCode,
    "Order demo tidak perlu diperpanjang.",
  );
  if (!checked.ok) {
    return checked.result;
  }
  const code = checked.code;

  if (
    typeof extraDays !== "number" ||
    !Number.isInteger(extraDays) ||
    extraDays < 1 ||
    extraDays > MAX_EXTEND_DAYS
  ) {
    return fail(
      "INVALID_INPUT",
      `Jumlah hari perpanjangan harus bilangan bulat 1..${MAX_EXTEND_DAYS}.`,
    );
  }

  const order = deps.repo.findOrderByCode(code);
  if (!order) {
    return fail("NOT_FOUND", `Order ${code} tidak ditemukan.`);
  }

  if (
    !isOrderStatus(order.status) ||
    (order.status !== "active" && order.status !== "expired")
  ) {
    return fail(
      "INVALID_STATUS",
      `Order ${code} berstatus "${order.status}". Hanya order "active" atau "expired" yang dapat diperpanjang.`,
    );
  }

  if (order.status === "expired" && !canTransition("expired", "active")) {
    return fail("INVALID_STATUS", `Transisi expired -> active tidak diizinkan.`);
  }

  const gift = deps.repo.findGiftByOrderCode(code);
  if (!gift) {
    return fail("NOT_FOUND", `Data gift untuk order ${code} tidak ditemukan.`);
  }

  const nowMs = resolveNowMs(deps);
  const nowIso = new Date(nowMs).toISOString();
  const existingExpiresMs = Date.parse(gift.expiresAt.trim());
  const settings = deps.repo.readSettingsMap();
  const graceDays = parsePositiveIntSetting(
    settings.grace_days,
    DEFAULT_GRACE_DAYS,
  );

  let nextExpiresMs: number;
  if (order.status === "expired") {
    if (Number.isNaN(existingExpiresMs)) {
      return fail(
        "EXPIRED",
        `Tanggal kedaluwarsa gift ${code} tidak valid sehingga masa tenggang tidak dapat diverifikasi.`,
      );
    }
    const graceDeadlineMs = existingExpiresMs + graceDays * DAY_MS;
    if (nowMs > graceDeadlineMs) {
      return fail(
        "EXPIRED",
        `Masa tenggang ${graceDays} hari untuk order ${code} telah berakhir.`,
      );
    }
    nextExpiresMs = nowMs + extraDays * DAY_MS;
  } else {
    const baseMs = Number.isNaN(existingExpiresMs)
      ? nowMs
      : Math.max(existingExpiresMs, nowMs);
    nextExpiresMs = baseMs + extraDays * DAY_MS;
  }

  const nextExpiresIso = new Date(nextExpiresMs).toISOString();
  const previousStatus = order.status;

  try {
    deps.repo.updateOrderAndGift({
      orderCode: code,
      orderPatch: {
        status: "active",
        updatedAt: nowIso,
      },
      giftPatch: {
        expiresAt: nextExpiresIso,
      },
      guard: {
        allowedStatuses: [previousStatus],
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CONFLICT_STATUS") {
      return fail(
        "INVALID_STATUS",
        `Status order ${code} berubah saat diproses. Muat ulang dan coba lagi.`,
      );
    }
    throw err;
  }

  recordAudit(deps, {
    nowIso,
    action: "EXTEND_ORDER",
    orderCode: code,
    detail: {
      previousStatus,
      extraDays,
      previousExpiresAt: gift.expiresAt,
      expiresAt: nextExpiresIso,
    },
  });

  return {
    ok: true,
    data: {
      orderCode: code,
      status: "active",
      previousStatus,
      extraDays,
      expiresAt: nextExpiresIso,
    },
    message: `Masa aktif order ${code} diperpanjang ${extraDays} hari hingga ${nextExpiresIso}.`,
  };
}

/**
 * Menangguhkan atau mengaktifkan kembali gift, serta menandai laporan terkait sebagai resolved bila ada.
 */
export function toggleSuspendOrder(
  orderCode: string,
  deps: AdminActionDeps,
  opts?: { forceSuspend?: boolean; reportId?: string },
): AdminActionResult<ToggleSuspendOrderData> {
  const checked = validateMutableOrderCode<ToggleSuspendOrderData>(
    orderCode,
    "Order demo tidak dapat ditangguhkan melalui menu admin.",
  );
  if (!checked.ok) {
    return checked.result;
  }
  const code = checked.code;

  const order = deps.repo.findOrderByCode(code);
  if (!order) {
    return fail("NOT_FOUND", `Order ${code} tidak ditemukan.`);
  }

  if (order.status === "deleted") {
    return fail(
      "INVALID_STATUS",
      `Order ${code} sudah dihapus permanen dan tidak dapat diubah.`,
    );
  }

  const gift = deps.repo.findGiftByOrderCode(code);
  if (!gift) {
    return fail("NOT_FOUND", `Data gift untuk order ${code} tidak ditemukan.`);
  }

  const nextSuspended =
    typeof opts?.forceSuspend === "boolean"
      ? opts.forceSuspend
      : !gift.isSuspended;
  const nowIso = new Date(resolveNowMs(deps)).toISOString();

  try {
    deps.repo.updateOrderAndGift({
      orderCode: code,
      orderPatch: { updatedAt: nowIso },
      giftPatch: { isSuspended: nextSuspended },
      guard: { allowedStatuses: [order.status] },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CONFLICT_STATUS") {
      return fail(
        "INVALID_STATUS",
        `Status order ${code} berubah saat diproses. Muat ulang dan coba lagi.`,
      );
    }
    throw err;
  }

  const cleanReportId =
    typeof opts?.reportId === "string" ? opts.reportId.trim() : "";
  let reportResolved: boolean | undefined;
  if (cleanReportId.length > 0) {
    reportResolved = deps.repo.updateReportStatus(cleanReportId, "resolved");
  }

  recordAudit(deps, {
    nowIso,
    action: nextSuspended ? "SUSPEND_GIFT" : "UNSUSPEND_GIFT",
    orderCode: code,
    detail: {
      isSuspended: nextSuspended,
      ...(cleanReportId.length > 0
        ? { reportId: cleanReportId, reportResolved }
        : {}),
    },
  });

  return {
    ok: true,
    data: {
      orderCode: code,
      isSuspended: nextSuspended,
      ...(cleanReportId.length > 0
        ? { reportId: cleanReportId, reportResolved }
        : {}),
    },
    message: nextSuspended
      ? `Gift untuk order ${code} berhasil ditangguhkan.`
      : `Gift untuk order ${code} berhasil diaktifkan kembali.`,
  };
}

/**
 * Menghapus permanen aset Drive (file terlebih dulu, lalu folder), menghapus baris `Assets`,
 * dan mengosongkan PII serta konten pada `Orders` & `Gifts` sambil menyisakan baris `status = "deleted"`.
 */
export function permanentlyDeleteOrder(
  orderCode: string,
  deps: AdminActionDeps,
  opts?: { reason?: string; actorLabel?: string; skipAudit?: boolean },
): AdminActionResult<PermanentlyDeleteOrderData> {
  const checked = validateMutableOrderCode<PermanentlyDeleteOrderData>(
    orderCode,
    "Order demo tidak dapat dihapus permanen.",
  );
  if (!checked.ok) {
    return checked.result;
  }
  const code = checked.code;

  const order = deps.repo.findOrderByCode(code);
  if (!order) {
    return fail("NOT_FOUND", `Order ${code} tidak ditemukan.`);
  }

  if (!isOrderStatus(order.status) || !canTransition(order.status, "deleted")) {
    return fail(
      "INVALID_STATUS",
      `Order ${code} berstatus "${order.status}" dan tidak dapat ditransisikan ke "deleted".`,
    );
  }

  const assets = deps.repo.findAllAssetsByOrderCode(code);
  const fileIdSet = new Set<string>();
  for (const asset of assets) {
    if (asset.orderCode !== code) {
      continue;
    }
    const fid =
      typeof asset.driveFileId === "string" ? asset.driveFileId.trim() : "";
    if (fid.length > 0) {
      fileIdSet.add(fid);
    }
  }

  const paymentProofId =
    typeof order.paymentProofFileId === "string"
      ? order.paymentProofFileId.trim()
      : "";
  if (paymentProofId.length > 0) {
    fileIdSet.add(paymentProofId);
  }

  const folderId =
    typeof order.driveFolderId === "string" ? order.driveFolderId.trim() : "";

  let deletedDriveCount = 0;
  try {
    for (const fileId of fileIdSet) {
      if (fileId === folderId) {
        continue;
      }
      removeDriveIdSafely(deps.drive, fileId);
      deletedDriveCount += 1;
    }
    if (folderId.length > 0) {
      removeDriveIdSafely(deps.drive, folderId);
      deletedDriveCount += 1;
    }
  } catch (err) {
    const errMsg =
      err instanceof Error ? err.message : String(err ?? "Kesalahan Drive");
    return fail(
      "INTERNAL",
      `Gagal menghapus file Drive untuk ${code} (${errMsg}). Penghapusan dibatalkan sebelum mengubah Sheet.`,
    );
  }

  const deletedAssetRows = deps.repo.deleteAssetsByOrderCode(code);
  const nowIso = new Date(resolveNowMs(deps)).toISOString();
  const existingGift = deps.repo.findGiftByOrderCode(code);

  try {
    deps.repo.updateOrderAndGift({
      orderCode: code,
      orderPatch: {
        status: "deleted",
        manageTokenHash: "",
        buyerName: "",
        buyerWhatsapp: "",
        paymentProofFileId: "",
        rejectReason: "",
        publicId: "",
        driveFolderId: "",
        adminPreviewLink: "",
        updatedAt: nowIso,
      },
      ...(existingGift
        ? {
            giftPatch: {
              publicId: "",
              customSlug: "",
              contentJson: "",
              themeJson: "",
              passwordHash: "",
              passwordSalt: "",
              passwordHint: "",
              isSuspended: false,
            },
          }
        : {}),
      guard: {
        allowedStatuses: [order.status],
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CONFLICT_STATUS") {
      return fail(
        "INVALID_STATUS",
        `Status order ${code} berubah saat penghapusan berlangsung.`,
      );
    }
    throw err;
  }

  if (opts?.skipAudit !== true) {
    const cleanReason =
      typeof opts?.reason === "string" ? opts.reason.trim() : "";
    recordAudit(deps, {
      nowIso,
      action: "DELETE_ORDER_PERMANENT",
      orderCode: code,
      actorLabel: opts?.actorLabel,
      detail: {
        previousStatus: order.status,
        deletedDriveCount,
        deletedAssetRows,
        ...(cleanReason.length > 0 ? { reason: cleanReason } : {}),
      },
    });
  }

  return {
    ok: true,
    data: {
      orderCode: code,
      status: "deleted",
      deletedDriveCount,
      deletedAssetRows,
    },
    message: `Order ${code} dihapus permanen (${deletedDriveCount} objek Drive, ${deletedAssetRows} baris aset).`,
  };
}

/**
 * Membuat order uji internal berstatus `draft` dengan `priceIdr = 0` untuk pengujian admin.
 */
export function createTestOrder(
  deps: AdminActionDeps,
  opts?: { templateId?: string },
): AdminActionResult<CreateTestOrderData> {
  const rawTemplateId =
    typeof opts?.templateId === "string" && opts.templateId.trim().length > 0
      ? opts.templateId.trim()
      : "birthday-story";
  if (!isOrderableTemplateId(rawTemplateId)) {
    return fail(
      "INVALID_INPUT",
      "Template yang dipilih belum tersedia untuk order uji.",
    );
  }

  if (typeof deps.randomBytes !== "function") {
    return fail("INTERNAL", "Sumber byte acak belum tersedia.");
  }

  const secret =
    typeof deps.getHmacSecret === "function"
      ? readValidatedHmacSecret({ getHmacSecret: deps.getHmacSecret })
      : null;
  if (secret === null) {
    return fail("INTERNAL", "Konfigurasi HMAC_SECRET belum tersedia.");
  }

  let orderCode = "";
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
    const candidate = generateOrderCode(deps.randomBytes);
    if (!deps.repo.findOrderByCode(candidate)) {
      orderCode = candidate;
      break;
    }
  }
  if (!orderCode) {
    return fail(
      "INTERNAL",
      "Gagal membuat kode order uji unik. Silakan coba lagi.",
    );
  }

  const manageToken = generateRandomToken(deps.randomBytes, 32);
  const manageTokenHash = hashManageToken(secret, manageToken);
  const settings = deps.repo.readSettingsMap();
  const draftDays = parsePositiveIntSetting(
    settings.draft_days,
    DEFAULT_DRAFT_DAYS,
  );
  const nowMs = resolveNowMs(deps);
  const nowIso = new Date(nowMs).toISOString();
  const draftExpiresAt = new Date(nowMs + draftDays * DAY_MS).toISOString();

  const baseUrl = normalizeSiteBaseUrl(deps.siteBaseUrl ?? "");
  const manageLink = `${baseUrl}/kelola/${encodeURIComponent(orderCode)}?t=${encodeURIComponent(manageToken)}`;
  const { adminPreviewLink, adminManageLink } = buildOptionalAdminLinks(
    deps,
    orderCode,
  );

  const order: OrderFullRecord = {
    orderCode,
    templateId: rawTemplateId,
    status: "draft",
    publicId: "",
    manageTokenHash,
    buyerName: "Uji Internal Admin",
    buyerWhatsapp: "",
    priceIdr: 0,
    paymentProofFileId: "",
    paidAt: "",
    reviewedAt: "",
    rejectReason: "",
    acceptedTermsAt: "",
    draftExpiresAt,
    createdAt: nowIso,
    updatedAt: nowIso,
    driveFolderId: "",
    adminPreviewLink,
  };

  const gift: GiftRecord = {
    publicId: "",
    orderCode,
    customSlug: "",
    contentJson: JSON.stringify(createDefaultBirthdayStoryDraftContent()),
    themeJson: JSON.stringify(DEFAULT_THEME),
    passwordHash: "",
    passwordSalt: "",
    passwordHint: "",
    activatedAt: "",
    expiresAt: "",
    isSuspended: false,
    viewCount: 0,
    firstViewedAt: "",
    lastViewedAt: "",
  };

  deps.repo.createOrderWithGift({ order, gift });

  recordAudit(deps, {
    nowIso,
    action: "CREATE_TEST_ORDER",
    orderCode,
    detail: { templateId: rawTemplateId, priceIdr: 0, draftExpiresAt },
  });

  return {
    ok: true,
    data: {
      orderCode,
      manageToken,
      manageLink,
      adminPreviewLink,
      adminManageLink,
      templateId: rawTemplateId,
      draftExpiresAt,
    },
    message: `Order uji ${orderCode} berhasil dibuat.`,
  };
}
