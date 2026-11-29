import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bytesToHex } from "../src/core/crypto";
import { validateBirthdayStoryContent, validateThemeConfig } from "../src/core/gift-validation";
import { SHEET_SCHEMAS } from "../src/core/schema";
import { verifyGiftPassword } from "../src/core/tokens";

const VALID_SECRET = "rahasia-uji-temu-waktu-minimal-32-karakter";

type CellValue = string | number | boolean | Date;

interface MockSheetState {
  name: string;
  rows: CellValue[][];
  frozenRows: number;
  getValuesCalls: number;
  setValuesCalls: Array<{
    row: number;
    col: number;
    numRows: number;
    numCols: number;
    values: CellValue[][];
  }>;
}

function createMockSheet(name: string, initialRows: CellValue[][] = []): MockSheetState {
  return {
    name,
    rows: initialRows.map((r) => [...r]),
    frozenRows: 0,
    getValuesCalls: 0,
    setValuesCalls: [],
  };
}

function makeGasSheetAdapter(state: MockSheetState) {
  return {
    getName: () => state.name,
    getLastRow: () => state.rows.length,
    getLastColumn: () =>
      state.rows.reduce((max, row) => Math.max(max, row.length), 0),
    setFrozenRows: (rows: number) => {
      state.frozenRows = rows;
    },
    getRange: (row: number, col: number, numRows = 1, numCols = 1) => ({
      getValues: () => {
        state.getValuesCalls += 1;
        const out: CellValue[][] = [];
        for (let r = 0; r < numRows; r += 1) {
          const srcRow = state.rows[row - 1 + r] ?? [];
          const outRow: CellValue[] = [];
          for (let c = 0; c < numCols; c += 1) {
            outRow.push(srcRow[col - 1 + c] ?? "");
          }
          out.push(outRow);
        }
        return out;
      },
      setValues: (values: CellValue[][]) => {
        state.setValuesCalls.push({ row, col, numRows, numCols, values });
        for (let r = 0; r < values.length; r += 1) {
          const targetRowIdx = row - 1 + r;
          while (state.rows.length <= targetRowIdx) {
            state.rows.push([]);
          }
          for (let c = 0; c < values[r].length; c += 1) {
            state.rows[targetRowIdx][col - 1 + c] = values[r][c];
          }
        }
      },
    }),
  };
}

function setupGasGlobals(opts?: {
  scriptProperties?: Record<string, string>;
  lockAcquired?: boolean;
  sheets?: Record<string, MockSheetState>;
  cacheThrowOnPut?: boolean;
  cacheNull?: boolean;
}) {
  const props = { ...(opts?.scriptProperties ?? {}) };
  const sheets = opts?.sheets ?? {};
  const cacheMap = new Map<string, { value: string; ttl: number }>();
  let uuidCounter = 0;

  const lockObj = {
    tryLock: vi.fn(() => opts?.lockAcquired ?? true),
    releaseLock: vi.fn(),
  };

  const spreadsheetObj = {
    getId: () => "mock-sheet-id",
    getName: () => "Mock Temu Waktu DB",
    getSheetByName: (name: string) => {
      const s = sheets[name];
      return s ? makeGasSheetAdapter(s) : null;
    },
    insertSheet: (name: string) => {
      const s = createMockSheet(name);
      sheets[name] = s;
      return makeGasSheetAdapter(s);
    },
    getSheets: () => Object.values(sheets).map((s) => makeGasSheetAdapter(s)),
  };

  const rootFolder = {
    getName: () => "Temu Waktu Gift",
    getId: () => "mock-root-folder",
  };

  const globalAny = globalThis as Record<string, unknown>;

  globalAny.PropertiesService = {
    getScriptProperties: () => ({
      getProperty: (key: string) => (key in props ? props[key] : null),
    }),
  };

  globalAny.Utilities = {
    getUuid: () => {
      uuidCounter += 1;
      return `00000000-0000-4000-8000-${String(uuidCounter).padStart(12, "0")}`;
    },
  };

  globalAny.LockService = {
    getScriptLock: () => lockObj,
  };

  globalAny.SpreadsheetApp = {
    openById: vi.fn(() => spreadsheetObj),
    getActiveSpreadsheet: vi.fn(() => spreadsheetObj),
  };

  globalAny.DriveApp = {
    getFolderById: vi.fn(() => rootFolder),
    getFoldersByName: vi.fn(() => ({
      hasNext: () => false,
      next: () => rootFolder,
    })),
    createFolder: vi.fn(() => rootFolder),
  };

  globalAny.CacheService = {
    getScriptCache: () =>
      opts?.cacheNull
        ? null
        : {
            get: vi.fn((key: string) => cacheMap.get(key)?.value ?? null),
            put: vi.fn((key: string, value: string, ttl: number) => {
              if (opts?.cacheThrowOnPut) {
                throw new Error("Cache quota");
              }
              cacheMap.set(key, { value, ttl });
            }),
          },
  };

  globalAny.ContentService = {
    MimeType: { JSON: "JSON" },
    createTextOutput: (text: string) => ({
      getContent: () => text,
      setMimeType: function () {
        return this;
      },
    }),
  };

  globalAny.Logger = {
    log: vi.fn(),
  };

  return { props, sheets, cacheMap, lockObj, spreadsheetObj, rootFolder };
}

function createEmptyDbSheets(): Record<string, MockSheetState> {
  const sheets: Record<string, MockSheetState> = {};
  for (const schema of SHEET_SCHEMAS) {
    sheets[schema.name] = createMockSheet(schema.name, [[...schema.headers]]);
  }
  return sheets;
}

describe("Integrasi Layanan Apps Script (Task 7)", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    const globalAny = globalThis as Record<string, unknown>;
    delete globalAny.PropertiesService;
    delete globalAny.Utilities;
    delete globalAny.LockService;
    delete globalAny.SpreadsheetApp;
    delete globalAny.DriveApp;
    delete globalAny.CacheService;
    delete globalAny.ContentService;
    delete globalAny.Logger;
  });

  describe("auth.ts", () => {
    it("getHmacSecret membaca HMAC_SECRET dari ScriptProperties tanpa fallback", async () => {
      setupGasGlobals({ scriptProperties: { HMAC_SECRET: VALID_SECRET } });
      const { getHmacSecret } = await import("../src/auth");
      expect(getHmacSecret()).toBe(VALID_SECRET);
    });

    it("getHmacSecret melempar error jika HMAC_SECRET kosong atau < 16 karakter", async () => {
      setupGasGlobals({ scriptProperties: {} });
      const { getHmacSecret } = await import("../src/auth");
      expect(() => getHmacSecret()).toThrow(/HMAC_SECRET/);

      setupGasGlobals({ scriptProperties: { HMAC_SECRET: "pendek" } });
      expect(() => getHmacSecret()).toThrow(/HMAC_SECRET/);
    });

    it("gasRandomBytes menghasilkan panjang byte tepat memakai Utilities.getUuid + sha256", async () => {
      setupGasGlobals();
      const { gasRandomBytes } = await import("../src/auth");
      expect(gasRandomBytes(0)).toEqual(new Uint8Array(0));
      const b16 = gasRandomBytes(16);
      const b48 = gasRandomBytes(48);
      expect(b16).toBeInstanceOf(Uint8Array);
      expect(b16).toHaveLength(16);
      expect(b48).toBeInstanceOf(Uint8Array);
      expect(b48).toHaveLength(48);
      expect(bytesToHex(b16)).not.toBe(bytesToHex(gasRandomBytes(16)));
    });
  });

  describe("drive.ts", () => {
    it("getOrCreateRootFolder memakai DRIVE_ROOT_FOLDER_ID bila tersedia atau membuat folder root", async () => {
      setupGasGlobals({
        scriptProperties: { DRIVE_ROOT_FOLDER_ID: "folder-abc" },
      });
      const driveMod = await import("../src/drive");
      const folder = driveMod.getOrCreateRootFolder();
      expect(folder.getId()).toBe("mock-root-folder");

      setupGasGlobals({ scriptProperties: {} });
      const created = driveMod.getOrCreateRootFolder();
      expect(created.getName()).toBe("Temu Waktu Gift");
    });
  });

  describe("sheets.ts — createSheetsRepository & seedDemoBirthdayStoryGifts", () => {
    it("membaca tiap tab dalam 1 batch getValues() dan menangani baris lama/kosong/Date secara defensif", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(
        ["", "harus-dilewati"],
        ["  price_idr  ", 45000],
        ["admin_wa", "  628123456789  "],
      );
      sheets.Templates.rows.push(
        ["", "Tanpa ID", "", 1, true, 1],
        ["birthday-story", "Birthday Story", "Desc", "1", "TRUE", "1"],
        ["anniversary", "Anniversary", "Desc", 1, false, 2],
      );
      sheets.Music.rows.push(
        ["", "Tanpa Track", "A", "CC0", "https://example.com", "/m.mp3", "calm", 60, true],
        ["trk_1", "Pagi Cerah", "Studio", "CC0", "https://example.com", "/music/pagi.mp3", "warm", "95", "true"],
        ["trk_2", "Nonaktif", "Studio", "CC0", "https://example.com", "/music/off.mp3", "calm", 80, false],
      );
      sheets.Orders.rows.push(
        ["", "birthday-story", "active", "", "", "", 0, "", "", "", "", "", "", "", "", "pid-kosong", "", ""],
        ["TW-OLD12345", "birthday-story", "active", "", "", "", 35000, "", "", "", "", "", "", "", "", "pidlegacy0001", "", ""],
      );
      sheets.Gifts.rows.push(
        ["", "TW-MISSINGPID", "no-pid", "{}", "{}", "", "", "", "", "", false, 0, "", ""],
        [
          "pidlegacy0001",
          "TW-OLD12345",
          "  slug-lama  ",
          "{}",
          '{"presetId":"rose","motion":"calm"}',
          "",
          "",
          "",
          new Date("2026-10-01T00:00:00.000Z"),
          new Date("2027-10-01T00:00:00.000Z"),
          "FALSE",
          "7",
          "",
          "",
        ],
      );
      sheets.Assets.rows.push(
        ["", "TW-OLD12345", "photo", "drv_skip", "image/jpeg", 100, ""],
        ["ast_1", "TW-OLD12345", "photo", "drv_ok_1", "image/jpeg", "2048", ""],
        ["ast_2", "TW-OLD12345", "payment_proof", "drv_proof", "image/png", 1024, ""],
      );

      setupGasGlobals({ sheets });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      expect(repo.readSettingsMap()).toEqual({
        price_idr: "45000",
        admin_wa: "628123456789",
      });
      expect(sheets.Settings.getValuesCalls).toBe(1);

      expect(repo.listActiveTemplates()).toEqual([
        {
          id: "birthday-story",
          name: "Birthday Story",
          description: "Desc",
          schemaVersion: 1,
          isActive: true,
          sortOrder: 1,
        },
      ]);
      expect(sheets.Templates.getValuesCalls).toBe(1);

      expect(repo.listActiveMusicTracks()).toEqual([
        {
          trackId: "trk_1",
          title: "Pagi Cerah",
          artist: "Studio",
          licenseSource: "CC0",
          licenseUrl: "https://example.com",
          filePath: "/music/pagi.mp3",
          mood: "warm",
          durationSec: 95,
          isActive: true,
        },
      ]);
      expect(sheets.Music.getValuesCalls).toBe(1);

      const gift = repo.findGiftBySlugOrPublicId("slug-lama");
      expect(gift).not.toBeNull();
      expect(gift?.publicId).toBe("pidlegacy0001");
      expect(gift?.activatedAt).toBe("2026-10-01T00:00:00.000Z");
      expect(gift?.expiresAt).toBe("2027-10-01T00:00:00.000Z");
      expect(gift?.isSuspended).toBe(false);
      expect(gift?.viewCount).toBe(7);

      expect(repo.findOrderByCode("TW-OLD12345")).toEqual({
        orderCode: "TW-OLD12345",
        templateId: "birthday-story",
        status: "active",
        publicId: "pidlegacy0001",
      });

      expect(repo.findPhotoAssetsByOrderCode("TW-OLD12345")).toEqual([
        {
          assetId: "ast_1",
          orderCode: "TW-OLD12345",
          kind: "photo",
          driveFileId: "drv_ok_1",
          mime: "image/jpeg",
          sizeBytes: 2048,
        },
      ]);
    });

    it("incrementGiftViewCount mengunci script lock 10s dan menulis 3 kolom [view_count, first_viewed_at, last_viewed_at] dalam 1 setValues", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Gifts.rows.push([
        "demo-sari-bimo",
        "TW-DEMO0001",
        "demo-sari-bimo",
        "{}",
        "{}",
        "",
        "",
        "",
        "2026-10-01T00:00:00.000Z",
        "2027-10-01T00:00:00.000Z",
        false,
        0,
        "",
        "",
      ]);

      const { lockObj } = setupGasGlobals({ sheets, lockAcquired: true });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      const firstCount = repo.incrementGiftViewCount(
        "demo-sari-bimo",
        "2026-11-29T03:00:00.000Z",
      );
      expect(firstCount).toBe(1);
      expect(lockObj.tryLock).toHaveBeenCalledWith(10_000);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);
      expect(sheets.Gifts.setValuesCalls).toHaveLength(1);
      expect(sheets.Gifts.setValuesCalls[0]).toMatchObject({
        row: 2,
        col: 12,
        numRows: 1,
        numCols: 3,
        values: [[1, "2026-11-29T03:00:00.000Z", "2026-11-29T03:00:00.000Z"]],
      });

      const secondCount = repo.incrementGiftViewCount(
        "demo-sari-bimo",
        "2026-11-29T04:00:00.000Z",
      );
      expect(secondCount).toBe(2);
      expect(sheets.Gifts.setValuesCalls[1].values).toEqual([
        [2, "2026-11-29T03:00:00.000Z", "2026-11-29T04:00:00.000Z"],
      ]);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(2);
    });

    it("incrementGiftViewCount melempar SERVER_BUSY bila tryLock gagal", async () => {
      const sheets = createEmptyDbSheets();
      setupGasGlobals({ sheets, lockAcquired: false });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      expect(() =>
        repo.incrementGiftViewCount("demo-sari-bimo", "2026-11-29T03:00:00.000Z"),
      ).toThrow(/SERVER_BUSY/);
    });

    it("seedDemoBirthdayStoryGifts menambahkan 2 demo Sari & Bimo + Orders aktif secara idempoten tanpa menyentuh baris lama", async () => {
      const sheets = createEmptyDbSheets();
      const legacyOrder = [
        "TW-LEGACY01",
        "birthday-story",
        "active",
        "hash",
        "Pemesan Lama",
        "628111",
        35000,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "legacy000001",
        "",
        "",
      ];
      const legacyGift = [
        "legacy000001",
        "TW-LEGACY01",
        "gift-lama",
        "{}",
        "{}",
        "",
        "",
        "",
        "2026-10-01T00:00:00.000Z",
        "2027-10-01T00:00:00.000Z",
        false,
        5,
        "",
        "",
      ];
      sheets.Orders.rows.push(legacyOrder);
      sheets.Gifts.rows.push(legacyGift);

      const { lockObj } = setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
      });
      const { seedDemoBirthdayStoryGifts, createSheetsRepository } = await import(
        "../src/sheets"
      );

      const firstRun = seedDemoBirthdayStoryGifts();
      expect(firstRun.ordersAdded).toBe(2);
      expect(firstRun.giftsAdded).toBe(2);
      expect(lockObj.tryLock).toHaveBeenCalledWith(15_000);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);

      expect(sheets.Orders.rows).toHaveLength(4);
      expect(sheets.Gifts.rows).toHaveLength(4);
      expect(sheets.Orders.rows[1]).toEqual(legacyOrder);
      expect(sheets.Gifts.rows[1]).toEqual(legacyGift);

      const repo = createSheetsRepository();
      const openOrder = repo.findOrderByCode("TW-DEMO0001");
      const lockedOrder = repo.findOrderByCode("TW-DEMO0002");
      expect(openOrder).toEqual({
        orderCode: "TW-DEMO0001",
        templateId: "birthday-story",
        status: "active",
        publicId: "demo-sari-bimo",
      });
      expect(lockedOrder).toEqual({
        orderCode: "TW-DEMO0002",
        templateId: "birthday-story",
        status: "active",
        publicId: "demo-sari-kunci",
      });

      const openGift = repo.findGiftBySlugOrPublicId("demo-sari-bimo");
      const lockedGift = repo.findGiftBySlugOrPublicId("demo-sari-kunci");
      expect(openGift).not.toBeNull();
      expect(openGift?.passwordHash).toBe("");
      expect(lockedGift).not.toBeNull();
      expect(lockedGift?.passwordHash.length).toBeGreaterThan(0);
      expect(lockedGift?.passwordSalt.length).toBeGreaterThan(0);
      expect(
        verifyGiftPassword(
          VALID_SECRET,
          lockedGift!.passwordSalt,
          "bintang25",
          lockedGift!.passwordHash,
        ),
      ).toBe(true);

      for (const g of [openGift!, lockedGift!]) {
        const parsedContent = JSON.parse(g.contentJson);
        const contentCheck = validateBirthdayStoryContent(parsedContent);
        expect(contentCheck.ok).toBe(true);
        const themeCheck = validateThemeConfig(JSON.parse(g.themeJson));
        expect(themeCheck.ok).toBe(true);
      }

      const secondRun = seedDemoBirthdayStoryGifts();
      expect(secondRun.ordersAdded).toBe(0);
      expect(secondRun.giftsAdded).toBe(0);
      expect(sheets.Orders.rows).toHaveLength(4);
      expect(sheets.Gifts.rows).toHaveLength(4);
    });
  });

  describe("Code.ts — doGet, doPost, CacheService", () => {
    it("doGet ?action=ping mengembalikan phase: 1 dan menolak action lain", async () => {
      setupGasGlobals();
      const { doGet } = await import("../src/Code");

      const pingOut = JSON.parse(
        doGet({ parameter: { action: "ping" } } as unknown as GoogleAppsScript.Events.DoGet).getContent(),
      );
      expect(pingOut.ok).toBe(true);
      expect(pingOut.data.phase).toBe(1);
      expect(pingOut.data.method).toBe("GET");

      const badOut = JSON.parse(
        doGet({ parameter: { action: "getGift" } } as unknown as GoogleAppsScript.Events.DoGet).getContent(),
      );
      expect(badOut.ok).toBe(false);
      expect(badOut.error.code).toBe("INVALID_INPUT");
    });

    it("doPost merutekan ping, getPublicConfig, getGift, unlock, view dan menolak action unknown/spike", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      sheets.Templates.rows.push([
        "birthday-story",
        "Birthday Story",
        "Kejutan ulang tahun",
        1,
        true,
        1,
      ]);

      const { cacheMap } = setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
      });

      const { seedDemoBirthdayStoryGifts } = await import("../src/sheets");
      seedDemoBirthdayStoryGifts();

      const { doPost } = await import("../src/Code");
      const post = (payload: Record<string, unknown>) =>
        JSON.parse(
          doPost({
            postData: { contents: JSON.stringify(payload) },
          } as GoogleAppsScript.Events.DoPost).getContent(),
        );

      const pingRes = post({ action: "ping" });
      expect(pingRes.ok).toBe(true);
      expect(pingRes.data.phase).toBe(1);

      const cfgRes = post({ action: "getPublicConfig" });
      expect(cfgRes.ok).toBe(true);
      expect(cfgRes.data.priceIdr).toBe(35000);
      expect(cacheMap.get("public_config_v1")?.ttl).toBe(300);

      const lockedRes = post({ action: "getGift", slug: "demo-sari-kunci" });
      expect(lockedRes.ok).toBe(true);
      expect(lockedRes.data.locked).toBe(true);
      expect(lockedRes.data.content).toBeUndefined();

      const unlockRes = post({
        action: "unlock",
        slug: "demo-sari-kunci",
        password: "bintang25",
      });
      expect(unlockRes.ok).toBe(true);
      expect(typeof unlockRes.data.unlockToken).toBe("string");

      const unlockedRes = post({
        action: "getGift",
        slug: "demo-sari-kunci",
        unlockToken: unlockRes.data.unlockToken,
      });
      expect(unlockedRes.ok).toBe(true);
      expect(unlockedRes.data.locked).toBe(false);
      expect(unlockedRes.data.content.recipient.name).toBe("Sari Kusuma");

      const viewRes = post({
        action: "view",
        publicId: "demo-sari-bimo",
        viewerKey: "viewer-abc",
      });
      expect(viewRes.ok).toBe(true);
      expect(viewRes.data.counted).toBe(true);

      const unknownRes = post({ action: "spike_latency" });
      expect(unknownRes).toEqual({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Action tidak dikenali pada Fase 1.",
        },
      });
    });

    it("CacheStore wrapper tetap aman saat CacheService null atau put melempar error", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
        cacheThrowOnPut: true,
      });

      const { doPost } = await import("../src/Code");
      const res = JSON.parse(
        doPost({
          postData: { contents: JSON.stringify({ action: "getPublicConfig" }) },
        } as GoogleAppsScript.Events.DoPost).getContent(),
      );
      expect(res.ok).toBe(true);
      expect(res.data.priceIdr).toBe(35000);
    });

    it("doPost yang memicu exception internal tidak membocorkan rawMsg ke klien dan mencatat error ke Logger.log", async () => {
      setupGasGlobals({ scriptProperties: { HMAC_SECRET: VALID_SECRET } });
      const globalAny = globalThis as Record<string, unknown>;
      globalAny.SpreadsheetApp = {
        openById: vi.fn(() => {
          throw new Error("Detail internal spreadsheet rahasia");
        }),
        getActiveSpreadsheet: vi.fn(() => {
          throw new Error("Detail internal spreadsheet rahasia");
        }),
      };

      const { doPost } = await import("../src/Code");
      const res = JSON.parse(
        doPost({
          postData: { contents: JSON.stringify({ action: "getPublicConfig" }) },
        } as GoogleAppsScript.Events.DoPost).getContent(),
      );

      expect(res).toEqual({
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Terjadi kesalahan internal pada server.",
        },
      });
      expect(JSON.stringify(res)).not.toContain("Detail internal spreadsheet rahasia");
      expect((globalAny.Logger as { log: ReturnType<typeof vi.fn> }).log).toHaveBeenCalledWith(
        "Detail internal spreadsheet rahasia",
      );

      // Pastikan cabang RATE_LIMITED: di catch juga tidak diteruskan ke klien
      globalAny.SpreadsheetApp = {
        openById: vi.fn(() => {
          throw new Error("RATE_LIMITED: pesan internal palsu");
        }),
        getActiveSpreadsheet: vi.fn(() => {
          throw new Error("RATE_LIMITED: pesan internal palsu");
        }),
      };
      const rateLikeRes = JSON.parse(
        doPost({
          postData: { contents: JSON.stringify({ action: "getPublicConfig" }) },
        } as GoogleAppsScript.Events.DoPost).getContent(),
      );
      expect(rateLikeRes).toEqual({
        ok: false,
        error: {
          code: "INTERNAL",
          message: "Terjadi kesalahan internal pada server.",
        },
      });
      expect((globalAny.Logger as { log: ReturnType<typeof vi.fn> }).log).toHaveBeenCalledWith(
        "RATE_LIMITED: pesan internal palsu",
      );
    });
  });
});
