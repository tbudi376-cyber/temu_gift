import { gasRandomBytes, getHmacSecret } from "./auth";
import type { AdminRepository } from "./core/admin-actions";
import { generateRandomToken, isValidOrderCode } from "./core/codes";
import type { BirthdayStoryGiftContent } from "./core/gift-validation";
import type {
  AssetFullRecord,
  AuditEntry,
  GiftRecord,
  MusicTrackRecord,
  OrderFullRecord,
  ReportRecord,
  TemplateRecord,
} from "./core/handlers";
import {
  DEFAULT_MUSIC_ROWS,
  DEFAULT_SETTINGS_ROWS,
  DEFAULT_TEMPLATES_ROWS,
  SHEET_SCHEMAS,
  inspectHeaderRow,
  sanitizeCellForSheet,
  shouldSeedDefaultRows,
} from "./core/schema";
import { buildDriveFileLink, hashGiftPassword } from "./core/tokens";
import { createDriveOrderStore } from "./drive";

export interface SheetSetupItem {
  name: string;
  action: "created" | "header_written" | "verified" | "header_mismatch";
  seededRows: number;
  missingHeaders?: string[];
  extraHeaders?: string[];
  actualHeaders?: string[];
}

export interface SetupDatabaseReport {
  spreadsheetId: string;
  spreadsheetName: string;
  ok: boolean;
  tabs: SheetSetupItem[];
  extraTabs: string[];
  timestamp: string;
}

export interface SeedDemoGiftsReport {
  ok: true;
  ordersAdded: number;
  giftsAdded: number;
  skipped: string[];
  timestamp: string;
}

export interface SeedMusicReport {
  ok: true;
  added: number;
  skipped: string[];
  timestamp: string;
}

export interface CleanupLiveTestOrdersReport {
  ok: true;
  cleaned: string[];
  skipped: string[];
  notFound: string[];
  deletedDriveIds: string[];
  deletedRows: {
    assets: number;
    gifts: number;
    orders: number;
  };
  timestamp: string;
}

const TEMPLATES_COL_COUNT = 6;
const ORDERS_COL_COUNT = 18;
const ORDERS_PAYMENT_PROOF_COL = 8;
const GIFTS_COL_COUNT = 14;
const ASSETS_COL_COUNT = 7;
const MUSIC_COL_COUNT = 9;
const REPORTS_COL_COUNT = 6;
const SETTINGS_COL_COUNT = 2;
const AUDIT_COL_COUNT = 5;

const DEMO_DURATION_MS = 365 * 24 * 60 * 60 * 1000;

function applyPaymentProofRichTextLink(
  ordersSheet: GoogleAppsScript.Spreadsheet.Sheet,
  rowIndex: number,
  paymentProofFileId: string,
): void {
  const trimmedId = paymentProofFileId.trim();
  if (trimmedId.length === 0) {
    return;
  }
  const linkUrl = buildDriveFileLink(trimmedId);
  if (linkUrl.length === 0) {
    return;
  }
  if (
    typeof SpreadsheetApp === "undefined" ||
    typeof SpreadsheetApp.newRichTextValue !== "function"
  ) {
    return;
  }
  const cellRange = ordersSheet.getRange(rowIndex, ORDERS_PAYMENT_PROOF_COL);
  if (typeof cellRange.setRichTextValue !== "function") {
    return;
  }
  const richText = SpreadsheetApp.newRichTextValue()
    .setText(trimmedId)
    .setLinkUrl(linkUrl)
    .build();
  cellRange.setRichTextValue(richText);
}

function cellToString(cell: unknown): string {
  if (cell === null || cell === undefined) {
    return "";
  }
  if (cell instanceof Date) {
    return Number.isNaN(cell.getTime()) ? "" : cell.toISOString();
  }
  return String(cell).trim();
}

function cellToBoolean(cell: unknown): boolean {
  if (typeof cell === "boolean") {
    return cell;
  }
  if (typeof cell === "number") {
    return cell === 1;
  }
  if (typeof cell === "string") {
    const normalized = cell.trim().toLowerCase();
    return (
      normalized === "true" ||
      normalized === "1" ||
      normalized === "yes" ||
      normalized === "ya"
    );
  }
  return false;
}

function cellToInt(cell: unknown, fallback = 0): number {
  if (typeof cell === "number") {
    return Number.isFinite(cell) ? Math.trunc(cell) : fallback;
  }
  if (typeof cell === "string") {
    const trimmed = cell.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      return fallback;
    }
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function readTabDataRows(
  ss: GoogleAppsScript.Spreadsheet.Spreadsheet,
  tabName: string,
  colCount: number,
): unknown[][] {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    return [];
  }
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }
  return sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
}

function getRequiredSheet(
  ss: GoogleAppsScript.Spreadsheet.Spreadsheet,
  tabName: string,
): GoogleAppsScript.Spreadsheet.Sheet {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    throw new Error(`Tab ${tabName} tidak ditemukan di Spreadsheet.`);
  }
  return sheet;
}

function withScriptLock<T>(timeoutMs: number, fn: () => T): T {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(timeoutMs)) {
    throw new Error("SERVER_BUSY");
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function applyDefinedPatch<T extends object>(base: T, patch: Partial<T>): T {
  const out = { ...base };
  for (const [key, value] of Object.entries(patch) as [
    keyof T,
    T[keyof T] | undefined,
  ][]) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function rowToOrderFullRecord(row: unknown[]): OrderFullRecord {
  return {
    orderCode: cellToString(row[0]),
    templateId: cellToString(row[1]),
    status: cellToString(row[2]),
    manageTokenHash: cellToString(row[3]),
    buyerName: cellToString(row[4]),
    buyerWhatsapp: cellToString(row[5]),
    priceIdr: Math.max(0, cellToInt(row[6], 0)),
    paymentProofFileId: cellToString(row[7]),
    paidAt: cellToString(row[8]),
    reviewedAt: cellToString(row[9]),
    rejectReason: cellToString(row[10]),
    acceptedTermsAt: cellToString(row[11]),
    draftExpiresAt: cellToString(row[12]),
    createdAt: cellToString(row[13]),
    updatedAt: cellToString(row[14]),
    publicId: cellToString(row[15]),
    driveFolderId: cellToString(row[16]),
    adminPreviewLink: cellToString(row[17]),
  };
}

function orderFullRecordToRow(
  order: OrderFullRecord,
): (string | number | boolean)[] {
  return [
    order.orderCode,
    order.templateId,
    order.status,
    order.manageTokenHash,
    sanitizeCellForSheet(order.buyerName),
    order.buyerWhatsapp,
    order.priceIdr,
    order.paymentProofFileId,
    order.paidAt,
    order.reviewedAt,
    sanitizeCellForSheet(order.rejectReason),
    order.acceptedTermsAt,
    order.draftExpiresAt,
    order.createdAt,
    order.updatedAt,
    order.publicId,
    order.driveFolderId,
    order.adminPreviewLink,
  ];
}

function rowToGiftRecord(row: unknown[]): GiftRecord {
  return {
    publicId: cellToString(row[0]),
    orderCode: cellToString(row[1]),
    customSlug: cellToString(row[2]),
    contentJson: cellToString(row[3]),
    themeJson: cellToString(row[4]),
    passwordHash: cellToString(row[5]),
    passwordSalt: cellToString(row[6]),
    passwordHint: cellToString(row[7]),
    activatedAt: cellToString(row[8]),
    expiresAt: cellToString(row[9]),
    isSuspended: cellToBoolean(row[10]),
    viewCount: Math.max(0, cellToInt(row[11], 0)),
    firstViewedAt: cellToString(row[12]),
    lastViewedAt: cellToString(row[13]),
  };
}

function giftRecordToRow(gift: GiftRecord): (string | number | boolean)[] {
  return [
    gift.publicId,
    gift.orderCode,
    sanitizeCellForSheet(gift.customSlug),
    sanitizeCellForSheet(gift.contentJson),
    sanitizeCellForSheet(gift.themeJson),
    gift.passwordHash,
    gift.passwordSalt,
    sanitizeCellForSheet(gift.passwordHint),
    gift.activatedAt,
    gift.expiresAt,
    gift.isSuspended,
    gift.viewCount,
    gift.firstViewedAt,
    gift.lastViewedAt,
  ];
}

function rowToAssetFullRecord(row: unknown[]): AssetFullRecord {
  return {
    assetId: cellToString(row[0]),
    orderCode: cellToString(row[1]),
    kind: cellToString(row[2]),
    driveFileId: cellToString(row[3]),
    mime: cellToString(row[4]),
    sizeBytes: Math.max(0, cellToInt(row[5], 0)),
    createdAt: cellToString(row[6]),
  };
}

function assetFullRecordToRow(
  asset: AssetFullRecord,
): (string | number | boolean)[] {
  return [
    asset.assetId,
    asset.orderCode,
    asset.kind,
    asset.driveFileId,
    sanitizeCellForSheet(asset.mime),
    asset.sizeBytes,
    asset.createdAt,
  ];
}

function rowToReportRecord(row: unknown[]): ReportRecord {
  return {
    reportId: cellToString(row[0]),
    publicId: cellToString(row[1]),
    reason: cellToString(row[2]),
    note: cellToString(row[3]),
    status: cellToString(row[4]),
    createdAt: cellToString(row[5]),
  };
}

function reportRecordToRow(
  report: ReportRecord,
): (string | number | boolean)[] {
  return [
    report.reportId,
    report.publicId,
    sanitizeCellForSheet(report.reason),
    sanitizeCellForSheet(report.note),
    sanitizeCellForSheet(report.status),
    report.createdAt,
  ];
}

export function getSpreadsheet(): GoogleAppsScript.Spreadsheet.Spreadsheet {
  const sheetId = (
    PropertiesService.getScriptProperties().getProperty("SHEET_ID") ?? ""
  ).trim();

  if (sheetId) {
    return SpreadsheetApp.openById(sheetId);
  }

  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error(
      "Spreadsheet tidak ditemukan. Atur Script Property SHEET_ID atau jalankan sebagai container-bound script.",
    );
  }
  return active;
}

function seedTabIfEmpty(
  sheet: GoogleAppsScript.Spreadsheet.Sheet,
  tabName: string,
): number {
  const lastRow = sheet.getLastRow();
  if (!shouldSeedDefaultRows(lastRow)) {
    return 0;
  }

  if (tabName === "Templates") {
    const rows = DEFAULT_TEMPLATES_ROWS.map((row) => [...row]);
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    return rows.length;
  }

  if (tabName === "Settings") {
    const rows = DEFAULT_SETTINGS_ROWS.map((row) => [...row]);
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
    return rows.length;
  }

  return 0;
}

export function setupDatabase(): SetupDatabaseReport {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15_000)) {
    throw new Error(
      "SERVER_BUSY: Gagal memperoleh LockService saat menjalankan setupDatabase(). Coba lagi beberapa saat.",
    );
  }

  try {
    const ss = getSpreadsheet();
    const expectedNames = new Set(SHEET_SCHEMAS.map((s) => s.name));
    const tabs: SheetSetupItem[] = [];
    let hasMismatch = false;

    for (const schema of SHEET_SCHEMAS) {
      let sheet = ss.getSheetByName(schema.name);

      if (!sheet) {
        sheet = ss.insertSheet(schema.name);
        sheet
          .getRange(1, 1, 1, schema.headers.length)
          .setValues([[...schema.headers]]);
        sheet.setFrozenRows(1);
        const seededRows = seedTabIfEmpty(sheet, schema.name);
        tabs.push({
          name: schema.name,
          action: "created",
          seededRows,
        });
        continue;
      }

      const maxCols = Math.max(sheet.getLastColumn(), schema.headers.length);
      const actualRow =
        sheet.getLastRow() > 0 && maxCols > 0
          ? sheet.getRange(1, 1, 1, maxCols).getValues()[0]
          : [];
      const inspection = inspectHeaderRow(schema.headers, actualRow);

      if (inspection.status === "empty") {
        sheet
          .getRange(1, 1, 1, schema.headers.length)
          .setValues([[...schema.headers]]);
        sheet.setFrozenRows(1);
        const seededRows = seedTabIfEmpty(sheet, schema.name);
        tabs.push({
          name: schema.name,
          action: "header_written",
          seededRows,
        });
      } else if (inspection.status === "match") {
        const seededRows = seedTabIfEmpty(sheet, schema.name);
        tabs.push({
          name: schema.name,
          action: "verified",
          seededRows,
        });
      } else {
        hasMismatch = true;
        tabs.push({
          name: schema.name,
          action: "header_mismatch",
          seededRows: 0,
          missingHeaders: inspection.missing,
          extraHeaders: inspection.extra,
          actualHeaders: inspection.actual,
        });
      }
    }

    const extraTabs = ss
      .getSheets()
      .map((s) => s.getName())
      .filter((name) => !expectedNames.has(name));

    const report: SetupDatabaseReport = {
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      ok: !hasMismatch,
      tabs,
      extraTabs,
      timestamp: new Date().toISOString(),
    };

    Logger.log(JSON.stringify(report, null, 2));
    return report;
  } finally {
    lock.releaseLock();
  }
}

export function createSheetsRepository(): AdminRepository {
  let cachedSpreadsheet: GoogleAppsScript.Spreadsheet.Spreadsheet | null = null;
  const resolveSpreadsheet = () => {
    if (!cachedSpreadsheet) {
      cachedSpreadsheet = getSpreadsheet();
    }
    return cachedSpreadsheet;
  };

  return {
    readSettingsMap(): Record<string, string> {
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Settings",
        SETTINGS_COL_COUNT,
      );
      const map: Record<string, string> = {};
      for (const row of rows) {
        const key = cellToString(row[0]);
        if (key.length === 0) {
          continue;
        }
        map[key] = cellToString(row[1]);
      }
      return map;
    },

    listActiveTemplates(): TemplateRecord[] {
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Templates",
        TEMPLATES_COL_COUNT,
      );
      const out: TemplateRecord[] = [];
      for (const row of rows) {
        const id = cellToString(row[0]);
        if (id.length === 0) {
          continue;
        }
        const isActive = cellToBoolean(row[4]);
        if (!isActive) {
          continue;
        }
        out.push({
          id,
          name: cellToString(row[1]),
          description: cellToString(row[2]),
          schemaVersion: Math.max(1, cellToInt(row[3], 1)),
          isActive,
          sortOrder: cellToInt(row[5], 0),
        });
      }
      return out;
    },

    listActiveMusicTracks(): MusicTrackRecord[] {
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Music",
        MUSIC_COL_COUNT,
      );
      const out: MusicTrackRecord[] = [];
      for (const row of rows) {
        const trackId = cellToString(row[0]);
        if (trackId.length === 0) {
          continue;
        }
        const isActive = cellToBoolean(row[8]);
        if (!isActive) {
          continue;
        }
        out.push({
          trackId,
          title: cellToString(row[1]),
          artist: cellToString(row[2]),
          licenseSource: cellToString(row[3]),
          licenseUrl: cellToString(row[4]),
          filePath: cellToString(row[5]),
          mood: cellToString(row[6]),
          durationSec: Math.max(0, cellToInt(row[7], 0)),
          isActive,
        });
      }
      return out;
    },

    findGiftBySlugOrPublicId(slugOrPid: string): GiftRecord | null {
      const target = slugOrPid.trim();
      if (target.length === 0) {
        return null;
      }
      const targetLower = target.toLowerCase();
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Gifts",
        GIFTS_COL_COUNT,
      );
      for (const row of rows) {
        const publicId = cellToString(row[0]);
        const orderCode = cellToString(row[1]);
        if (publicId.length === 0 || orderCode.length === 0) {
          continue;
        }
        const customSlug = cellToString(row[2]);
        if (
          publicId !== target &&
          customSlug.toLowerCase() !== targetLower
        ) {
          continue;
        }
        return rowToGiftRecord(row);
      }
      return null;
    },

    findGiftByOrderCode(orderCode: string): GiftRecord | null {
      const target = orderCode.trim().toUpperCase();
      if (target.length === 0) {
        return null;
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Gifts",
        GIFTS_COL_COUNT,
      );
      for (const row of rows) {
        const rowOrderCode = cellToString(row[1]);
        if (rowOrderCode.length === 0 || rowOrderCode.toUpperCase() !== target) {
          continue;
        }
        return rowToGiftRecord(row);
      }
      return null;
    },

    findGiftByCustomSlug(slug: string): GiftRecord | null {
      const target = slug.trim().toLowerCase();
      if (target.length === 0) {
        return null;
      }

      const ss = resolveSpreadsheet();
      const giftRows = readTabDataRows(ss, "Gifts", GIFTS_COL_COUNT);
      let orderStatusByCode: Map<string, string> | null = null;

      for (const row of giftRows) {
        const orderCode = cellToString(row[1]);
        if (orderCode.length === 0) {
          continue;
        }
        const publicId = cellToString(row[0]);
        const customSlug = cellToString(row[2]);
        const matchesPublicId =
          publicId.length > 0 && publicId.toLowerCase() === target;
        const matchesCustomSlug =
          customSlug.length > 0 && customSlug.toLowerCase() === target;
        if (!matchesPublicId && !matchesCustomSlug) {
          continue;
        }

        if (orderStatusByCode === null) {
          orderStatusByCode = new Map<string, string>();
          const orderRows = readTabDataRows(ss, "Orders", ORDERS_COL_COUNT);
          for (const oRow of orderRows) {
            const code = cellToString(oRow[0]).toUpperCase();
            if (code.length > 0) {
              orderStatusByCode.set(code, cellToString(oRow[2]));
            }
          }
        }

        if (orderStatusByCode.get(orderCode.toUpperCase()) === "deleted") {
          continue;
        }

        return rowToGiftRecord(row);
      }

      return null;
    },

    findOrderByCode(orderCode: string): OrderFullRecord | null {
      const target = orderCode.trim().toUpperCase();
      if (target.length === 0) {
        return null;
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Orders",
        ORDERS_COL_COUNT,
      );
      for (const row of rows) {
        const rowOrderCode = cellToString(row[0]);
        if (rowOrderCode.length === 0 || rowOrderCode.toUpperCase() !== target) {
          continue;
        }
        return rowToOrderFullRecord(row);
      }
      return null;
    },

    findPhotoAssetsByOrderCode(orderCode: string): AssetFullRecord[] {
      const target = orderCode.trim().toUpperCase();
      if (target.length === 0) {
        return [];
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Assets",
        ASSETS_COL_COUNT,
      );
      const out: AssetFullRecord[] = [];
      for (const row of rows) {
        const asset = rowToAssetFullRecord(row);
        if (
          asset.assetId.length === 0 ||
          asset.orderCode.toUpperCase() !== target ||
          asset.kind !== "photo" ||
          asset.driveFileId.length === 0
        ) {
          continue;
        }
        out.push(asset);
      }
      return out;
    },

    findAssetById(assetId: string): AssetFullRecord | null {
      const target = assetId.trim();
      if (target.length === 0) {
        return null;
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Assets",
        ASSETS_COL_COUNT,
      );
      for (const row of rows) {
        const asset = rowToAssetFullRecord(row);
        if (asset.assetId === target) {
          return asset;
        }
      }
      return null;
    },

    createOrderWithGift(input: {
      order: OrderFullRecord;
      gift: GiftRecord;
    }): void {
      withScriptLock(10_000, () => {
        const ss = resolveSpreadsheet();
        const ordersSheet = getRequiredSheet(ss, "Orders");
        const giftsSheet = getRequiredSheet(ss, "Gifts");

        const orderNextRow = Math.max(1, ordersSheet.getLastRow()) + 1;
        ordersSheet
          .getRange(orderNextRow, 1, 1, ORDERS_COL_COUNT)
          .setValues([orderFullRecordToRow(input.order)]);

        const giftNextRow = Math.max(1, giftsSheet.getLastRow()) + 1;
        giftsSheet
          .getRange(giftNextRow, 1, 1, GIFTS_COL_COUNT)
          .setValues([giftRecordToRow(input.gift)]);
      });
    },

    updateOrderAndGift(input: {
      orderCode: string;
      orderPatch?: Partial<OrderFullRecord>;
      giftPatch?: Partial<GiftRecord>;
      guard?: {
        allowedStatuses?: readonly string[];
        uniqueCustomSlug?: string;
      };
    }): void {
      const targetCode = input.orderCode.trim().toUpperCase();
      if (targetCode.length === 0) {
        throw new Error("orderCode tidak boleh kosong.");
      }

      withScriptLock(10_000, () => {
        const ss = resolveSpreadsheet();
        const hasOrderPatch =
          input.orderPatch !== undefined &&
          Object.keys(input.orderPatch).length > 0;
        const hasGiftPatch =
          input.giftPatch !== undefined &&
          Object.keys(input.giftPatch).length > 0;
        const allowedStatuses = input.guard?.allowedStatuses;
        const uniqueSlugTarget = (input.guard?.uniqueCustomSlug ?? "")
          .trim()
          .toLowerCase();
        const needOrdersRead =
          hasOrderPatch ||
          allowedStatuses !== undefined ||
          uniqueSlugTarget.length > 0;
        const needGiftsRead = hasGiftPatch || uniqueSlugTarget.length > 0;

        let ordersSheet: GoogleAppsScript.Spreadsheet.Sheet | null = null;
        let orderRowIndex = -1;
        let nextOrderRow: (string | number | boolean)[] | null = null;
        const orderStatusByCode = new Map<string, string>();

        if (needOrdersRead) {
          ordersSheet = getRequiredSheet(ss, "Orders");
          const lastOrderRow = ordersSheet.getLastRow();
          const orderRows =
            lastOrderRow > 1
              ? ordersSheet
                  .getRange(2, 1, lastOrderRow - 1, ORDERS_COL_COUNT)
                  .getValues()
              : [];
          for (let i = 0; i < orderRows.length; i += 1) {
            const rowCode = cellToString(orderRows[i][0]).toUpperCase();
            if (rowCode.length > 0) {
              orderStatusByCode.set(rowCode, cellToString(orderRows[i][2]));
            }
            if (rowCode === targetCode) {
              orderRowIndex = i + 2;
              const current = rowToOrderFullRecord(orderRows[i]);
              if (
                allowedStatuses !== undefined &&
                !allowedStatuses.includes(current.status)
              ) {
                throw new Error("CONFLICT_STATUS");
              }
              if (hasOrderPatch && input.orderPatch) {
                const merged = applyDefinedPatch(current, {
                  ...input.orderPatch,
                  orderCode: current.orderCode,
                });
                nextOrderRow = orderFullRecordToRow(merged);
              }
            }
          }
          if (
            (hasOrderPatch || allowedStatuses !== undefined) &&
            orderRowIndex < 2
          ) {
            throw new Error("Order tidak ditemukan saat memperbarui Orders.");
          }
        }

        let giftsSheet: GoogleAppsScript.Spreadsheet.Sheet | null = null;
        let giftRowIndex = -1;
        let nextGiftRow: (string | number | boolean)[] | null = null;

        if (needGiftsRead) {
          giftsSheet = getRequiredSheet(ss, "Gifts");
          const lastGiftRow = giftsSheet.getLastRow();
          const giftRows =
            lastGiftRow > 1
              ? giftsSheet
                  .getRange(2, 1, lastGiftRow - 1, GIFTS_COL_COUNT)
                  .getValues()
              : [];
          for (let j = 0; j < giftRows.length; j += 1) {
            const rowOrderCode = cellToString(giftRows[j][1]).toUpperCase();
            if (
              uniqueSlugTarget.length > 0 &&
              rowOrderCode.length > 0 &&
              rowOrderCode !== targetCode &&
              orderStatusByCode.get(rowOrderCode) !== "deleted"
            ) {
              const rowPublicId = cellToString(giftRows[j][0]).toLowerCase();
              const rowCustomSlug = cellToString(giftRows[j][2]).toLowerCase();
              if (
                rowPublicId === uniqueSlugTarget ||
                rowCustomSlug === uniqueSlugTarget
              ) {
                throw new Error("CONFLICT_SLUG");
              }
            }

            if (hasGiftPatch && input.giftPatch && rowOrderCode === targetCode) {
              giftRowIndex = j + 2;
              const current = rowToGiftRecord(giftRows[j]);
              const merged = applyDefinedPatch(current, {
                ...input.giftPatch,
                orderCode: current.orderCode,
              });
              nextGiftRow = giftRecordToRow(merged);
            }
          }
          if (hasGiftPatch && giftRowIndex < 2) {
            throw new Error("Gift tidak ditemukan saat memperbarui Gifts.");
          }
        }

        if (ordersSheet && orderRowIndex >= 2 && nextOrderRow) {
          ordersSheet
            .getRange(orderRowIndex, 1, 1, ORDERS_COL_COUNT)
            .setValues([nextOrderRow]);
          const nextProofId = cellToString(
            nextOrderRow[ORDERS_PAYMENT_PROOF_COL - 1],
          );
          if (nextProofId.length > 0) {
            applyPaymentProofRichTextLink(
              ordersSheet,
              orderRowIndex,
              nextProofId,
            );
          }
        }
        if (giftsSheet && giftRowIndex >= 2 && nextGiftRow) {
          giftsSheet
            .getRange(giftRowIndex, 1, 1, GIFTS_COL_COUNT)
            .setValues([nextGiftRow]);
        }
      });
    },

    addAssetRecord(
      asset: AssetFullRecord,
      guard?: {
        allowedOrderStatuses?: readonly string[];
        maxPhotos?: number;
      },
    ): void {
      withScriptLock(10_000, () => {
        const ss = resolveSpreadsheet();
        const targetCode = asset.orderCode.trim().toUpperCase();

        if (guard?.allowedOrderStatuses !== undefined) {
          const ordersSheet = getRequiredSheet(ss, "Orders");
          const lastOrderRow = ordersSheet.getLastRow();
          const orderRows =
            lastOrderRow > 1
              ? ordersSheet
                  .getRange(2, 1, lastOrderRow - 1, ORDERS_COL_COUNT)
                  .getValues()
              : [];
          let foundStatus: string | null = null;
          for (let i = 0; i < orderRows.length; i += 1) {
            if (cellToString(orderRows[i][0]).toUpperCase() === targetCode) {
              foundStatus = cellToString(orderRows[i][2]);
              break;
            }
          }
          if (foundStatus === null) {
            throw new Error("Order tidak ditemukan saat menambah aset.");
          }
          if (!guard.allowedOrderStatuses.includes(foundStatus)) {
            throw new Error("CONFLICT_STATUS");
          }
        }

        const assetsSheet = getRequiredSheet(ss, "Assets");
        if (guard?.maxPhotos !== undefined && asset.kind === "photo") {
          const lastAssetRow = assetsSheet.getLastRow();
          const assetRows =
            lastAssetRow > 1
              ? assetsSheet
                  .getRange(2, 1, lastAssetRow - 1, ASSETS_COL_COUNT)
                  .getValues()
              : [];
          let photoCount = 0;
          for (let i = 0; i < assetRows.length; i += 1) {
            const rowAssetId = cellToString(assetRows[i][0]);
            const rowOrderCode = cellToString(assetRows[i][1]).toUpperCase();
            const rowKind = cellToString(assetRows[i][2]);
            if (
              rowAssetId.length > 0 &&
              rowOrderCode === targetCode &&
              rowKind === "photo"
            ) {
              photoCount += 1;
            }
          }
          if (photoCount >= guard.maxPhotos) {
            throw new Error("QUOTA_EXCEEDED");
          }
        }

        const nextRow = Math.max(1, assetsSheet.getLastRow()) + 1;
        assetsSheet
          .getRange(nextRow, 1, 1, ASSETS_COL_COUNT)
          .setValues([assetFullRecordToRow(asset)]);
      });
    },

    deleteAssetRecord(assetId: string): boolean {
      const target = assetId.trim();
      return withScriptLock(10_000, () => {
        if (target.length === 0) {
          return false;
        }
        const assetsSheet = resolveSpreadsheet().getSheetByName("Assets");
        if (!assetsSheet) {
          return false;
        }
        const lastRow = assetsSheet.getLastRow();
        if (lastRow <= 1) {
          return false;
        }
        const rows = assetsSheet
          .getRange(2, 1, lastRow - 1, ASSETS_COL_COUNT)
          .getValues();
        for (let i = 0; i < rows.length; i += 1) {
          if (cellToString(rows[i][0]) === target) {
            assetsSheet.deleteRow(i + 2);
            return true;
          }
        }
        return false;
      });
    },

    setOrderDriveFolderId(
      orderCode: string,
      driveFolderId: string,
      updatedAt: string,
    ): void {
      const targetCode = orderCode.trim().toUpperCase();
      if (targetCode.length === 0) {
        throw new Error("orderCode tidak boleh kosong.");
      }
      withScriptLock(10_000, () => {
        const ordersSheet = getRequiredSheet(resolveSpreadsheet(), "Orders");
        const lastRow = ordersSheet.getLastRow();
        const rows =
          lastRow > 1
            ? ordersSheet
                .getRange(2, 1, lastRow - 1, ORDERS_COL_COUNT)
                .getValues()
            : [];
        for (let i = 0; i < rows.length; i += 1) {
          if (cellToString(rows[i][0]).toUpperCase() === targetCode) {
            const current = rowToOrderFullRecord(rows[i]);
            const next: OrderFullRecord = {
              ...current,
              driveFolderId,
              updatedAt,
            };
            ordersSheet
              .getRange(i + 2, 1, 1, ORDERS_COL_COUNT)
              .setValues([orderFullRecordToRow(next)]);
            return;
          }
        }
        throw new Error("Order tidak ditemukan saat menyimpan folder Drive.");
      });
    },

    recordPaymentProofAndSubmitReview(input: {
      orderCode: string;
      asset: AssetFullRecord;
      paymentProofFileId: string;
      paidAt: string;
      updatedAt: string;
      adminPreviewLink?: string;
    }): void {
      const targetCode = input.orderCode.trim().toUpperCase();
      if (targetCode.length === 0) {
        throw new Error("orderCode tidak boleh kosong.");
      }

      withScriptLock(10_000, () => {
        const ss = resolveSpreadsheet();
        const ordersSheet = getRequiredSheet(ss, "Orders");
        const assetsSheet = getRequiredSheet(ss, "Assets");

        const lastOrderRow = ordersSheet.getLastRow();
        const orderRows =
          lastOrderRow > 1
            ? ordersSheet
                .getRange(2, 1, lastOrderRow - 1, ORDERS_COL_COUNT)
                .getValues()
            : [];

        let orderRowIndex = -1;
        let nextOrderRow: (string | number | boolean)[] | null = null;
        for (let i = 0; i < orderRows.length; i += 1) {
          if (cellToString(orderRows[i][0]).toUpperCase() === targetCode) {
            orderRowIndex = i + 2;
            const current = rowToOrderFullRecord(orderRows[i]);
            if (current.status !== "awaiting_payment") {
              throw new Error("CONFLICT_STATUS");
            }
            const next: OrderFullRecord = {
              ...current,
              status: "in_review",
              paymentProofFileId: input.paymentProofFileId,
              paidAt: input.paidAt,
              updatedAt: input.updatedAt,
              ...(input.adminPreviewLink !== undefined &&
              input.adminPreviewLink.length > 0
                ? { adminPreviewLink: input.adminPreviewLink }
                : {}),
            };
            nextOrderRow = orderFullRecordToRow(next);
            break;
          }
        }

        if (orderRowIndex < 2 || !nextOrderRow) {
          throw new Error("Order tidak ditemukan saat mencatat bukti bayar.");
        }

        const nextAssetRow = Math.max(1, assetsSheet.getLastRow()) + 1;
        assetsSheet
          .getRange(nextAssetRow, 1, 1, ASSETS_COL_COUNT)
          .setValues([assetFullRecordToRow(input.asset)]);

        ordersSheet
          .getRange(orderRowIndex, 1, 1, ORDERS_COL_COUNT)
          .setValues([nextOrderRow]);
        applyPaymentProofRichTextLink(
          ordersSheet,
          orderRowIndex,
          input.paymentProofFileId,
        );
      });
    },

    findAllAssetsByOrderCode(orderCode: string): AssetFullRecord[] {
      const target = orderCode.trim().toUpperCase();
      if (target.length === 0) {
        return [];
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Assets",
        ASSETS_COL_COUNT,
      );
      const out: AssetFullRecord[] = [];
      for (const row of rows) {
        const asset = rowToAssetFullRecord(row);
        if (
          asset.assetId.length === 0 ||
          asset.orderCode.toUpperCase() !== target
        ) {
          continue;
        }
        out.push(asset);
      }
      return out;
    },

    deleteAssetsByOrderCode(orderCode: string): number {
      const target = orderCode.trim().toUpperCase();
      return withScriptLock(10_000, () => {
        if (target.length === 0) {
          return 0;
        }
        const assetsSheet = resolveSpreadsheet().getSheetByName("Assets");
        if (!assetsSheet) {
          return 0;
        }
        const lastRow = assetsSheet.getLastRow();
        if (lastRow <= 1) {
          return 0;
        }
        const rows = assetsSheet
          .getRange(2, 1, lastRow - 1, ASSETS_COL_COUNT)
          .getValues();
        const rowNumbers: number[] = [];
        for (let i = 0; i < rows.length; i += 1) {
          const rowAssetId = cellToString(rows[i][0]);
          const rowOrderCode = cellToString(rows[i][1]).toUpperCase();
          if (rowAssetId.length > 0 && rowOrderCode === target) {
            rowNumbers.push(i + 2);
          }
        }
        return deleteSheetRowsBottomUp(assetsSheet, rowNumbers);
      });
    },

    appendAuditEntry(entry: AuditEntry): void {
      withScriptLock(10_000, () => {
        const auditSheet = getRequiredSheet(resolveSpreadsheet(), "Audit");
        const nextRow = Math.max(1, auditSheet.getLastRow()) + 1;
        auditSheet
          .getRange(nextRow, 1, 1, AUDIT_COL_COUNT)
          .setValues([
            [
              entry.timestamp,
              sanitizeCellForSheet(entry.adminEmail),
              sanitizeCellForSheet(entry.action),
              sanitizeCellForSheet(entry.orderCode),
              sanitizeCellForSheet(entry.detail),
            ],
          ]);
      });
    },

    listAllOrders(): OrderFullRecord[] {
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Orders",
        ORDERS_COL_COUNT,
      );
      const out: OrderFullRecord[] = [];
      for (const row of rows) {
        const order = rowToOrderFullRecord(row);
        if (order.orderCode.length === 0) {
          continue;
        }
        out.push(order);
      }
      return out;
    },

    listAllGifts(): GiftRecord[] {
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Gifts",
        GIFTS_COL_COUNT,
      );
      const out: GiftRecord[] = [];
      for (const row of rows) {
        const gift = rowToGiftRecord(row);
        if (gift.orderCode.length === 0) {
          continue;
        }
        out.push(gift);
      }
      return out;
    },

    listAllAssets(): AssetFullRecord[] {
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Assets",
        ASSETS_COL_COUNT,
      );
      const out: AssetFullRecord[] = [];
      for (const row of rows) {
        const asset = rowToAssetFullRecord(row);
        if (asset.assetId.length === 0) {
          continue;
        }
        out.push(asset);
      }
      return out;
    },

    addReportRecord(report: ReportRecord): void {
      withScriptLock(10_000, () => {
        const reportsSheet = getRequiredSheet(resolveSpreadsheet(), "Reports");
        const nextRow = Math.max(1, reportsSheet.getLastRow()) + 1;
        reportsSheet
          .getRange(nextRow, 1, 1, REPORTS_COL_COUNT)
          .setValues([reportRecordToRow(report)]);
      });
    },

    findReportById(reportId: string): ReportRecord | null {
      const target = reportId.trim();
      if (target.length === 0) {
        return null;
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Reports",
        REPORTS_COL_COUNT,
      );
      for (const row of rows) {
        const report = rowToReportRecord(row);
        if (report.reportId === target) {
          return report;
        }
      }
      return null;
    },

    updateReportStatus(reportId: string, status: string): boolean {
      const target = reportId.trim();
      return withScriptLock(10_000, () => {
        if (target.length === 0) {
          return false;
        }
        const reportsSheet = resolveSpreadsheet().getSheetByName("Reports");
        if (!reportsSheet) {
          return false;
        }
        const lastRow = reportsSheet.getLastRow();
        if (lastRow <= 1) {
          return false;
        }
        const rows = reportsSheet
          .getRange(2, 1, lastRow - 1, REPORTS_COL_COUNT)
          .getValues();
        for (let i = 0; i < rows.length; i += 1) {
          if (cellToString(rows[i][0]) === target) {
            reportsSheet
              .getRange(i + 2, 5, 1, 1)
              .setValues([[sanitizeCellForSheet(status.trim())]]);
            return true;
          }
        }
        return false;
      });
    },

    incrementGiftViewCount(publicId: string, nowIso: string): number {
      const target = publicId.trim();
      if (target.length === 0) {
        return 0;
      }

      return withScriptLock(10_000, () => {
        const giftsSheet = resolveSpreadsheet().getSheetByName("Gifts");
        if (!giftsSheet) {
          return 0;
        }
        const lastRow = giftsSheet.getLastRow();
        if (lastRow <= 1) {
          return 0;
        }

        const rows = giftsSheet
          .getRange(2, 1, lastRow - 1, GIFTS_COL_COUNT)
          .getValues();
        for (let i = 0; i < rows.length; i += 1) {
          const row = rows[i];
          if (cellToString(row[0]) !== target) {
            continue;
          }

          const nextCount = Math.max(0, cellToInt(row[11], 0)) + 1;
          const existingFirstViewedAt = cellToString(row[12]);
          const nextFirstViewedAt =
            existingFirstViewedAt.length > 0 ? existingFirstViewedAt : nowIso;
          const nextLastViewedAt = nowIso;

          // Kolom 12..14 pada tab Gifts: view_count, first_viewed_at, last_viewed_at
          giftsSheet
            .getRange(i + 2, 12, 1, 3)
            .setValues([[nextCount, nextFirstViewedAt, nextLastViewedAt]]);
          return nextCount;
        }
        return 0;
      });
    },
  };
}

function buildDemoBirthdayContent(
  variant: "open" | "locked",
): BirthdayStoryGiftContent {
  if (variant === "open") {
    return {
      meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
      recipient: { name: "Sari Kusuma", nickname: "Sari" },
      sender: { name: "Bimo Pratama" },
      music: { mode: "none" },
      photos: [],
      scenes: {
        intro: {
          lines: [
            "Hai Sari,",
            "",
            "Ada cerita kecil untuk hari spesialmu.",
          ],
        },
        quiz: {
          enabled: true,
          questions: [
            {
              q: "Minuman hangat favorit yang sering kita pesan saat hujan?",
              options: [
                "Teh tarik hangat",
                "Kopi susu gula aren",
                "Cokelat panas",
              ],
              correctIndex: 0,
            },
            {
              q: "Tempat pertama kali kita merayakan ulang tahunmu bersama?",
              options: [
                "Taman kota sore hari",
                "Kedai buku sudut jalan",
                "Warung bakmi dekat stasiun",
              ],
              correctIndex: 1,
            },
          ],
        },
        letter: {
          enabled: true,
          paragraphs: [
            "Selamat bertambah usia, Sari. Terima kasih sudah selalu membawa ketenangan dan tawa di hari-hari biasa kita.",
            "Semoga tahun yang baru ini penuh langkah ringan, kabar baik yang datang tepat waktu, dan istirahat yang cukup.",
          ],
          signature: "Sahabatmu, Bimo",
        },
        finale: {
          headline: "Selamat Ulang Tahun, Sari!",
          polaroidPhotoIndex: 0,
          polaroidCaption: "Semoga hari ini hangat dan berkesan.",
        },
      },
    };
  }

  return {
    meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
    recipient: { name: "Sari Kusuma", nickname: "Sari" },
    sender: { name: "Bimo Pratama" },
    music: { mode: "none" },
    photos: [],
    scenes: {
      intro: {
        lines: [
          "Berhasil dibuka, Sari!",
          "",
          "Terima kasih sudah menebak kata sandi kecil ini.",
        ],
      },
      quiz: {
        enabled: true,
        questions: [
          {
            q: "Apa agenda paling sederhana yang paling kita tunggu tiap akhir pekan?",
            options: [
              "Jalan pagi mencari sarapan",
              "Menonton film dokumenter",
              "Berburu toko buku bekas",
            ],
            correctIndex: 2,
          },
        ],
      },
      letter: {
        enabled: true,
        paragraphs: [
          "Selamat ulang tahun yang ke-25, Sari. Halaman ini sengaja dikunci dengan kata sandi kecil agar hanya kamu yang membukanya lebih dulu.",
          "Terima kasih sudah menjadi teman berbagi cerita yang tulus sejak lama.",
        ],
        signature: "Dari Bimo",
      },
      finale: {
        headline: "Selamat Ulang Tahun ke-25!",
        polaroidPhotoIndex: 0,
        polaroidCaption: "Kejutan kecil untuk hari besarmu.",
      },
    },
  };
}

/**
 * Menambahkan 2 baris demo fiktif Sari & Bimo (`demo-sari-bimo` tanpa password
 * dan `demo-sari-kunci` ber-password "bintang25") beserta baris Orders aktifnya
 * secara idempoten tanpa menyentuh baris lama di Sheet.
 */
export function seedDemoBirthdayStoryGifts(): SeedDemoGiftsReport {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15_000)) {
    throw new Error(
      "SERVER_BUSY: Gagal memperoleh LockService saat menjalankan seedDemoBirthdayStoryGifts().",
    );
  }

  try {
    const secret = getHmacSecret();
    const ss = getSpreadsheet();
    const ordersSheet = ss.getSheetByName("Orders");
    const giftsSheet = ss.getSheetByName("Gifts");

    if (!ordersSheet || !giftsSheet) {
      throw new Error(
        "Tab Orders atau Gifts belum tersedia. Jalankan setupDatabase() terlebih dahulu.",
      );
    }

    const existingOrderRows = readTabDataRows(ss, "Orders", ORDERS_COL_COUNT);
    const existingGiftRows = readTabDataRows(ss, "Gifts", GIFTS_COL_COUNT);

    const existingOrderCodes = new Set<string>();
    for (const row of existingOrderRows) {
      const code = cellToString(row[0]);
      if (code.length > 0) {
        existingOrderCodes.add(code);
      }
    }

    const existingPublicIds = new Set<string>();
    const existingSlugs = new Set<string>();
    for (const row of existingGiftRows) {
      const pid = cellToString(row[0]);
      const slug = cellToString(row[2]);
      if (pid.length > 0) {
        existingPublicIds.add(pid);
      }
      if (slug.length > 0) {
        existingSlugs.add(slug);
      }
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + DEMO_DURATION_MS).toISOString();

    const lockedSalt = generateRandomToken(gasRandomBytes, 16);
    const lockedHash = hashGiftPassword(secret, lockedSalt, "bintang25");

    const demoEntries = [
      {
        orderCode: "TW-DEMO0001",
        publicId: "demo-sari-bimo",
        customSlug: "demo-sari-bimo",
        themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
        contentJson: JSON.stringify(buildDemoBirthdayContent("open")),
        passwordHash: "",
        passwordSalt: "",
        passwordHint: "",
      },
      {
        orderCode: "TW-DEMO0002",
        publicId: "demo-sari-kunci",
        customSlug: "demo-sari-kunci",
        themeJson: JSON.stringify({
          presetId: "midnight-gold",
          motion: "cinematic",
        }),
        contentJson: JSON.stringify(buildDemoBirthdayContent("locked")),
        passwordHash: lockedHash,
        passwordSalt: lockedSalt,
        passwordHint: "Benda langit malam + angka ulang tahun (demo: bintang25)",
      },
    ];

    const ordersToAppend: (string | number | boolean)[][] = [];
    const giftsToAppend: (string | number | boolean)[][] = [];
    const skipped: string[] = [];

    for (const entry of demoEntries) {
      if (existingOrderCodes.has(entry.orderCode)) {
        skipped.push(`Orders:${entry.orderCode}`);
      } else {
        ordersToAppend.push([
          entry.orderCode,
          "birthday-story",
          "active",
          "",
          "Pembuat Demo",
          "",
          0,
          "",
          nowIso,
          nowIso,
          "",
          nowIso,
          "",
          nowIso,
          nowIso,
          entry.publicId,
          "",
          "",
        ]);
      }

      if (
        existingPublicIds.has(entry.publicId) ||
        existingSlugs.has(entry.customSlug)
      ) {
        skipped.push(`Gifts:${entry.publicId}`);
      } else {
        giftsToAppend.push([
          entry.publicId,
          entry.orderCode,
          entry.customSlug,
          entry.contentJson,
          entry.themeJson,
          entry.passwordHash,
          entry.passwordSalt,
          entry.passwordHint,
          nowIso,
          expiresAtIso,
          false,
          0,
          "",
          "",
        ]);
      }
    }

    if (ordersToAppend.length > 0) {
      ordersSheet
        .getRange(ordersSheet.getLastRow() + 1, 1, ordersToAppend.length, ORDERS_COL_COUNT)
        .setValues(ordersToAppend);
    }

    if (giftsToAppend.length > 0) {
      giftsSheet
        .getRange(giftsSheet.getLastRow() + 1, 1, giftsToAppend.length, GIFTS_COL_COUNT)
        .setValues(giftsToAppend);
    }

    const report: SeedDemoGiftsReport = {
      ok: true,
      ordersAdded: ordersToAppend.length,
      giftsAdded: giftsToAppend.length,
      skipped,
      timestamp: nowIso,
    };
    Logger.log(JSON.stringify(report, null, 2));
    return report;
  } finally {
    lock.releaseLock();
  }
}

const DEMO_ORDER_CODES = new Set(["TW-DEMO0001", "TW-DEMO0002"]);

function deleteSheetRowsBottomUp(
  sheet: GoogleAppsScript.Spreadsheet.Sheet | null,
  rowNumbers: number[],
): number {
  if (!sheet || rowNumbers.length === 0) {
    return 0;
  }
  for (let i = rowNumbers.length - 1; i >= 0; i -= 1) {
    sheet.deleteRow(rowNumbers[i]);
  }
  return rowNumbers.length;
}

/**
 * Helper editor-only (TIDAK diekspos di doPost) untuk membersihkan order uji live
 * beserta aset Drive (foto, bukti bayar, folder order) dan baris Assets/Gifts/Orders.
 * Menolak kode demo (TW-DEMO0001, TW-DEMO0002) dan kode order tidak valid.
 */
export function cleanupLiveTestOrders(
  orderCodes: string[],
): CleanupLiveTestOrdersReport {
  const skipped: string[] = [];
  const validTargets: string[] = [];
  const validTargetSet = new Set<string>();

  if (Array.isArray(orderCodes)) {
    for (const raw of orderCodes) {
      const trimmed = typeof raw === "string" ? raw.trim() : String(raw ?? "");
      const normalized = trimmed.toUpperCase();
      if (DEMO_ORDER_CODES.has(normalized)) {
        skipped.push(normalized);
        continue;
      }
      if (!isValidOrderCode(normalized)) {
        skipped.push(trimmed);
        continue;
      }
      if (!validTargetSet.has(normalized)) {
        validTargetSet.add(normalized);
        validTargets.push(normalized);
      }
    }
  }

  const nowIso = new Date().toISOString();

  if (validTargets.length === 0) {
    const emptyReport: CleanupLiveTestOrdersReport = {
      ok: true,
      cleaned: [],
      skipped,
      notFound: [],
      deletedDriveIds: [],
      deletedRows: { assets: 0, gifts: 0, orders: 0 },
      timestamp: nowIso,
    };
    Logger.log(JSON.stringify(emptyReport, null, 2));
    return emptyReport;
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15_000)) {
    throw new Error(
      "SERVER_BUSY: Gagal memperoleh LockService saat menjalankan cleanupLiveTestOrders().",
    );
  }

  try {
    const ss = getSpreadsheet();
    const assetsSheet = ss.getSheetByName("Assets");
    const giftsSheet = ss.getSheetByName("Gifts");
    const ordersSheet = ss.getSheetByName("Orders");

    const assetRowNumbers: number[] = [];
    const giftRowNumbers: number[] = [];
    const orderRowNumbers: number[] = [];
    const matchedCodes = new Set<string>();
    const driveFileIds = new Set<string>();
    const driveFolderIds = new Set<string>();

    if (assetsSheet && assetsSheet.getLastRow() > 1) {
      const rows = assetsSheet
        .getRange(2, 1, assetsSheet.getLastRow() - 1, ASSETS_COL_COUNT)
        .getValues();
      for (let i = 0; i < rows.length; i += 1) {
        const rowOrderCode = cellToString(rows[i][1]).toUpperCase();
        if (!validTargetSet.has(rowOrderCode)) {
          continue;
        }
        matchedCodes.add(rowOrderCode);
        assetRowNumbers.push(i + 2);
        const driveFileId = cellToString(rows[i][3]);
        if (driveFileId.length > 0) {
          driveFileIds.add(driveFileId);
        }
      }
    }

    if (giftsSheet && giftsSheet.getLastRow() > 1) {
      const rows = giftsSheet
        .getRange(2, 1, giftsSheet.getLastRow() - 1, GIFTS_COL_COUNT)
        .getValues();
      for (let i = 0; i < rows.length; i += 1) {
        const rowOrderCode = cellToString(rows[i][1]).toUpperCase();
        if (!validTargetSet.has(rowOrderCode)) {
          continue;
        }
        matchedCodes.add(rowOrderCode);
        giftRowNumbers.push(i + 2);
      }
    }

    if (ordersSheet && ordersSheet.getLastRow() > 1) {
      const rows = ordersSheet
        .getRange(2, 1, ordersSheet.getLastRow() - 1, ORDERS_COL_COUNT)
        .getValues();
      for (let i = 0; i < rows.length; i += 1) {
        const rowOrderCode = cellToString(rows[i][0]).toUpperCase();
        if (!validTargetSet.has(rowOrderCode)) {
          continue;
        }
        matchedCodes.add(rowOrderCode);
        orderRowNumbers.push(i + 2);
        const paymentProofFileId = cellToString(rows[i][7]);
        if (paymentProofFileId.length > 0) {
          driveFileIds.add(paymentProofFileId);
        }
        const driveFolderId = cellToString(rows[i][16]);
        if (driveFolderId.length > 0) {
          driveFolderIds.add(driveFolderId);
        }
      }
    }

    const driveStore = createDriveOrderStore();
    const deletedDriveIds: string[] = [];
    for (const fileId of driveFileIds) {
      driveStore.removeFilePermanently(fileId);
      deletedDriveIds.push(fileId);
    }
    for (const folderId of driveFolderIds) {
      if (driveFileIds.has(folderId)) {
        continue;
      }
      driveStore.removeFilePermanently(folderId);
      deletedDriveIds.push(folderId);
    }

    const deletedAssets = deleteSheetRowsBottomUp(assetsSheet, assetRowNumbers);
    const deletedGifts = deleteSheetRowsBottomUp(giftsSheet, giftRowNumbers);
    const deletedOrders = deleteSheetRowsBottomUp(ordersSheet, orderRowNumbers);

    const cleaned: string[] = [];
    const notFound: string[] = [];
    for (const code of validTargets) {
      if (matchedCodes.has(code)) {
        cleaned.push(code);
      } else {
        notFound.push(code);
      }
    }

    const report: CleanupLiveTestOrdersReport = {
      ok: true,
      cleaned,
      skipped,
      notFound,
      deletedDriveIds,
      deletedRows: {
        assets: deletedAssets,
        gifts: deletedGifts,
        orders: deletedOrders,
      },
      timestamp: nowIso,
    };
    Logger.log(JSON.stringify(report, null, 2));
    return report;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menambahkan 2 baris musik default (`DEFAULT_MUSIC_ROWS`) ke tab `Music` secara idempoten
 * tanpa menimpa baris musik yang sudah ada.
 */
export function seedDefaultMusicTracks(): SeedMusicReport {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15_000)) {
    throw new Error(
      "SERVER_BUSY: Gagal memperoleh LockService saat menjalankan seedDefaultMusicTracks().",
    );
  }

  try {
    const ss = getSpreadsheet();
    const musicSheet = ss.getSheetByName("Music");
    if (!musicSheet) {
      throw new Error(
        "Tab Music belum tersedia. Jalankan setupDatabase() terlebih dahulu.",
      );
    }

    const existingRows = readTabDataRows(ss, "Music", MUSIC_COL_COUNT);
    const existingTrackIds = new Set<string>();
    for (const row of existingRows) {
      const trackId = cellToString(row[0]);
      if (trackId.length > 0) {
        existingTrackIds.add(trackId);
      }
    }

    const rowsToAppend: (string | number | boolean)[][] = [];
    const skipped: string[] = [];

    for (const row of DEFAULT_MUSIC_ROWS) {
      const trackId = row[0];
      if (existingTrackIds.has(trackId)) {
        skipped.push(trackId);
      } else {
        rowsToAppend.push([...row]);
      }
    }

    if (rowsToAppend.length > 0) {
      musicSheet
        .getRange(
          Math.max(1, musicSheet.getLastRow()) + 1,
          1,
          rowsToAppend.length,
          MUSIC_COL_COUNT,
        )
        .setValues(rowsToAppend);
    }

    const report: SeedMusicReport = {
      ok: true,
      added: rowsToAppend.length,
      skipped,
      timestamp: new Date().toISOString(),
    };
    Logger.log(JSON.stringify(report, null, 2));
    return report;
  } finally {
    lock.releaseLock();
  }
}
