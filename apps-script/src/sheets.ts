import { gasRandomBytes, getHmacSecret } from "./auth";
import { generateRandomToken } from "./core/codes";
import type { BirthdayStoryGiftContent } from "./core/gift-validation";
import type {
  AssetRecord,
  GiftRecord,
  GiftRepository,
  MusicTrackRecord,
  OrderRecord,
  TemplateRecord,
} from "./core/handlers";
import {
  DEFAULT_SETTINGS_ROWS,
  DEFAULT_TEMPLATES_ROWS,
  SHEET_SCHEMAS,
  inspectHeaderRow,
  shouldSeedDefaultRows,
} from "./core/schema";
import { hashGiftPassword } from "./core/tokens";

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

const TEMPLATES_COL_COUNT = 6;
const ORDERS_COL_COUNT = 18;
const GIFTS_COL_COUNT = 14;
const ASSETS_COL_COUNT = 7;
const MUSIC_COL_COUNT = 9;
const SETTINGS_COL_COUNT = 2;

const DEMO_DURATION_MS = 365 * 24 * 60 * 60 * 1000;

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

export function createSheetsRepository(): GiftRepository {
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
        if (publicId !== target && customSlug !== target) {
          continue;
        }
        return {
          publicId,
          orderCode,
          customSlug,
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
      return null;
    },

    findOrderByCode(orderCode: string): OrderRecord | null {
      const target = orderCode.trim();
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
        if (rowOrderCode.length === 0 || rowOrderCode !== target) {
          continue;
        }
        return {
          orderCode: rowOrderCode,
          templateId: cellToString(row[1]),
          status: cellToString(row[2]),
          publicId: cellToString(row[15]),
        };
      }
      return null;
    },

    findPhotoAssetsByOrderCode(orderCode: string): AssetRecord[] {
      const target = orderCode.trim();
      if (target.length === 0) {
        return [];
      }
      const rows = readTabDataRows(
        resolveSpreadsheet(),
        "Assets",
        ASSETS_COL_COUNT,
      );
      const out: AssetRecord[] = [];
      for (const row of rows) {
        const assetId = cellToString(row[0]);
        const rowOrderCode = cellToString(row[1]);
        const kind = cellToString(row[2]);
        const driveFileId = cellToString(row[3]);
        if (
          assetId.length === 0 ||
          rowOrderCode !== target ||
          kind !== "photo" ||
          driveFileId.length === 0
        ) {
          continue;
        }
        out.push({
          assetId,
          orderCode: rowOrderCode,
          kind,
          driveFileId,
          mime: cellToString(row[4]),
          sizeBytes: Math.max(0, cellToInt(row[5], 0)),
        });
      }
      return out;
    },

    incrementGiftViewCount(publicId: string, nowIso: string): number {
      const target = publicId.trim();
      if (target.length === 0) {
        return 0;
      }

      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10_000)) {
        throw new Error("SERVER_BUSY");
      }

      try {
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
      } finally {
        lock.releaseLock();
      }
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
