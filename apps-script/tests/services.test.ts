import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bytesToHex } from "../src/core/crypto";
import { validateBirthdayStoryContent, validateThemeConfig } from "../src/core/gift-validation";
import { SHEET_SCHEMAS } from "../src/core/schema";
import { verifyGiftPassword } from "../src/core/tokens";

const VALID_SECRET = "rahasia-uji-temu-waktu-minimal-32-karakter";
const VALID_ADMIN_SECRET = "rahasia-admin-temu-waktu-minimal-32-karakter";

type CellValue = string | number | boolean | Date;

interface MockRichTextValue {
  text: string;
  linkUrl: string | null;
  getText: () => string;
  getLinkUrl: () => string | null;
}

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
  setRichTextCalls: Array<{
    row: number;
    col: number;
    value: MockRichTextValue;
  }>;
  deleteRowCalls: number[];
}

function createMockSheet(name: string, initialRows: CellValue[][] = []): MockSheetState {
  return {
    name,
    rows: initialRows.map((r) => [...r]),
    frozenRows: 0,
    getValuesCalls: 0,
    setValuesCalls: [],
    setRichTextCalls: [],
    deleteRowCalls: [],
  };
}

function makeGasSheetAdapter(
  state: MockSheetState,
  callLog?: string[],
  activeRow?: number,
) {
  return {
    getName: () => state.name,
    getLastRow: () => state.rows.length,
    getLastColumn: () =>
      state.rows.reduce((max, row) => Math.max(max, row.length), 0),
    getActiveRange: () =>
      activeRow !== undefined
        ? {
            getRow: () => activeRow,
          }
        : null,
    setFrozenRows: (rows: number) => {
      state.frozenRows = rows;
    },
    deleteRow: (rowPosition: number) => {
      state.deleteRowCalls.push(rowPosition);
      if (rowPosition >= 1 && rowPosition <= state.rows.length) {
        state.rows.splice(rowPosition - 1, 1);
      }
      return makeGasSheetAdapter(state, callLog, activeRow);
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
        callLog?.push(`setValues:${state.name}`);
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
      setRichTextValue: (value: MockRichTextValue) => {
        callLog?.push(`setRichTextValue:${state.name}:r${row}c${col}`);
        state.setRichTextCalls.push({ row, col, value });
      },
    }),
  };
}

interface MockDriveFileState {
  id: string;
  name: string;
  mimeType: string;
  bytes: number[];
  sharingHistory: Array<{ access: string; permission: string }>;
  removed: boolean;
  trashed?: boolean;
}

interface MockDriveFolderState {
  id: string;
  name: string;
  trashed: boolean;
  folders: Map<string, MockDriveFolderState>;
  files: MockDriveFileState[];
  sharingHistory: Array<{ access: string; permission: string }>;
}

const DRIVE_ACCESS = {
  ANYONE_WITH_LINK: "ANYONE_WITH_LINK",
  PRIVATE: "PRIVATE",
  ANYONE: "ANYONE",
  DOMAIN: "DOMAIN",
} as const;

const DRIVE_PERMISSION = {
  VIEW: "VIEW",
  NONE: "NONE",
  EDIT: "EDIT",
  COMMENT: "COMMENT",
} as const;

function encodeBase64(bytes: readonly number[]): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    out += alphabet[(b0 >> 2) & 0x3f];
    out += alphabet[((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0f)];
    out += has1 ? alphabet[((b1 & 0x0f) << 2) | ((b2 >> 6) & 0x03)] : "=";
    out += has2 ? alphabet[b2 & 0x3f] : "=";
  }
  return out;
}

const VALID_JPEG_BYTES = [
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
];
const VALID_PNG_BYTES = [
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
];
const VALID_JPEG_BASE64 = encodeBase64(VALID_JPEG_BYTES);
const VALID_PNG_BASE64 = encodeBase64(VALID_PNG_BYTES);

function setupGasGlobals(opts?: {
  scriptProperties?: Record<string, string>;
  lockAcquired?: boolean;
  sheets?: Record<string, MockSheetState>;
  cacheThrowOnPut?: boolean;
  cacheNull?: boolean;
  urlFetchHandler?: (url: string, params?: Record<string, unknown>) => {
    getResponseCode: () => number;
    getContentText: () => string;
  };
  driveRemoveHandler?: (fileId: string) => void;
  activeSelection?: { sheetName: string; row: number } | null;
  activeUserEmail?: string;
  sessionThrows?: boolean;
  alertQueue?: Array<"OK" | "CANCEL" | "YES" | "NO" | "CLOSE">;
  promptQueue?: Array<{ button: "OK" | "CANCEL" | "CLOSE"; text: string }>;
  initialTriggers?: Array<{
    handlerFunction: string;
    everyDays?: number;
    atHour?: number;
  }>;
}) {
  const props = { ...(opts?.scriptProperties ?? {}) };
  const sheets = opts?.sheets ?? {};
  const cacheMap = new Map<string, { value: string; ttl: number }>();
  const callLog: string[] = [];
  let uuidCounter = 0;
  let driveIdCounter = 0;

  const lockObj = {
    tryLock: vi.fn(() => {
      callLog.push("tryLock");
      return opts?.lockAcquired ?? true;
    }),
    releaseLock: vi.fn(() => {
      callLog.push("releaseLock");
    }),
  };

  let activeSelection = opts?.activeSelection ?? null;

  const spreadsheetObj = {
    getId: () => "mock-sheet-id",
    getName: () => "Mock Temu Waktu DB",
    getSheetByName: (name: string) => {
      const s = sheets[name];
      return s ? makeGasSheetAdapter(s, callLog) : null;
    },
    getActiveSheet: () => {
      if (!activeSelection) {
        return null;
      }
      const s = sheets[activeSelection.sheetName];
      return s ? makeGasSheetAdapter(s, callLog, activeSelection.row) : null;
    },
    insertSheet: (name: string) => {
      const s = createMockSheet(name);
      sheets[name] = s;
      return makeGasSheetAdapter(s, callLog);
    },
    getSheets: () => Object.values(sheets).map((s) => makeGasSheetAdapter(s, callLog)),
  };

  const folderById = new Map<string, MockDriveFolderState>();
  const fileById = new Map<string, MockDriveFileState>();

  function makeFolderState(id: string, name: string): MockDriveFolderState {
    const state: MockDriveFolderState = {
      id,
      name,
      trashed: false,
      folders: new Map(),
      files: [],
      sharingHistory: [],
    };
    folderById.set(id, state);
    return state;
  }

  const rootFolderState = makeFolderState("mock-root-folder", "Temu Waktu Gift");

  function wrapDriveFile(state: MockDriveFileState) {
    return {
      getId: () => state.id,
      getName: () => state.name,
      isTrashed: () => Boolean(state.trashed),
      setSharing: vi.fn((access: string, permission: string) => {
        state.sharingHistory.push({ access, permission });
      }),
    };
  }

  function wrapDriveFolder(state: MockDriveFolderState): Record<string, unknown> {
    return {
      getName: () => state.name,
      getId: () => state.id,
      isTrashed: () => state.trashed,
      getFolders: vi.fn(() => {
        const list = Array.from(state.folders.values());
        let idx = 0;
        return {
          hasNext: () => idx < list.length,
          next: () => wrapDriveFolder(list[idx++]),
        };
      }),
      getFiles: vi.fn(() => {
        const list = state.files.filter((f) => !f.removed);
        let idx = 0;
        return {
          hasNext: () => idx < list.length,
          next: () => wrapDriveFile(list[idx++]),
        };
      }),
      getFoldersByName: vi.fn((childName: string) => {
        const found = state.folders.get(childName);
        let consumed = false;
        return {
          hasNext: () => Boolean(found) && !consumed,
          next: () => {
            if (!found || consumed) {
              throw new Error("No next folder");
            }
            consumed = true;
            return wrapDriveFolder(found);
          },
        };
      }),
      createFolder: vi.fn((childName: string) => {
        driveIdCounter += 1;
        const child = makeFolderState(`drv-fld-${driveIdCounter}`, childName);
        state.folders.set(childName, child);
        return wrapDriveFolder(child);
      }),
      createFile: vi.fn(
        (blob: { getBytes?: () => number[]; getContentType?: () => string; getName?: () => string }) => {
          driveIdCounter += 1;
          const fileState: MockDriveFileState = {
            id: `drv-file-${driveIdCounter}`,
            name: blob.getName?.() ?? "file",
            mimeType: blob.getContentType?.() ?? "application/octet-stream",
            bytes: blob.getBytes?.() ?? [],
            sharingHistory: [],
            removed: false,
          };
          state.files.push(fileState);
          fileById.set(fileState.id, fileState);
          return wrapDriveFile(fileState);
        },
      ),
      setSharing: vi.fn((access: string, permission: string) => {
        state.sharingHistory.push({ access, permission });
      }),
    };
  }

  const rootFolder = wrapDriveFolder(rootFolderState);
  const newBlobCalls: Array<{
    data: number[] | string;
    contentType?: string;
    name?: string;
  }> = [];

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
    newBlob: vi.fn(
      (data: number[] | string, contentType?: string, name?: string) => {
        const snapshot = Array.isArray(data) ? [...data] : data;
        newBlobCalls.push({ data: snapshot, contentType, name });
        return {
          getBytes: () => (Array.isArray(snapshot) ? snapshot : []),
          getContentType: () => contentType ?? "application/octet-stream",
          getName: () => name ?? "blob",
        };
      },
    ),
  };

  globalAny.LockService = {
    getScriptLock: () => lockObj,
  };

  const alertCalls: string[][] = [];
  const promptCalls: string[][] = [];
  const createdMenus: Array<{
    caption: string;
    items: Array<{ caption: string; functionName: string }>;
    separators: number;
    addedToUi: boolean;
  }> = [];
  const alertQueue = [...(opts?.alertQueue ?? [])];
  const promptQueue = [...(opts?.promptQueue ?? [])];

  const UI_BUTTON = {
    OK: "OK",
    CANCEL: "CANCEL",
    YES: "YES",
    NO: "NO",
    CLOSE: "CLOSE",
  } as const;
  const UI_BUTTON_SET = {
    OK: "OK",
    OK_CANCEL: "OK_CANCEL",
    YES_NO: "YES_NO",
    YES_NO_CANCEL: "YES_NO_CANCEL",
  } as const;

  const uiObj = {
    Button: UI_BUTTON,
    ButtonSet: UI_BUTTON_SET,
    createMenu: vi.fn((caption: string) => {
      const menuState = {
        caption,
        items: [] as Array<{ caption: string; functionName: string }>,
        separators: 0,
        addedToUi: false,
      };
      createdMenus.push(menuState);
      const menuBuilder = {
        addItem: (itemCaption: string, functionName: string) => {
          menuState.items.push({ caption: itemCaption, functionName });
          return menuBuilder;
        },
        addSeparator: () => {
          menuState.separators += 1;
          return menuBuilder;
        },
        addToUi: () => {
          menuState.addedToUi = true;
        },
      };
      return menuBuilder;
    }),
    alert: vi.fn((...args: unknown[]) => {
      alertCalls.push(args.map((a) => String(a)));
      return alertQueue.shift() ?? UI_BUTTON.OK;
    }),
    prompt: vi.fn((...args: unknown[]) => {
      promptCalls.push(args.map((a) => String(a)));
      const next = promptQueue.shift() ?? { button: UI_BUTTON.CANCEL, text: "" };
      return {
        getSelectedButton: () => next.button,
        getResponseText: () => next.text,
      };
    }),
  };

  globalAny.SpreadsheetApp = {
    openById: vi.fn(() => spreadsheetObj),
    getActiveSpreadsheet: vi.fn(() => spreadsheetObj),
    getUi: vi.fn(() => uiObj),
    newRichTextValue: vi.fn(() => {
      let text = "";
      let linkUrl: string | null = null;
      const builder = {
        setText: (value: string) => {
          text = value;
          return builder;
        },
        setLinkUrl: (url: string | null) => {
          linkUrl = url;
          return builder;
        },
        build: (): MockRichTextValue => ({
          text,
          linkUrl,
          getText: () => text,
          getLinkUrl: () => linkUrl,
        }),
      };
      return builder;
    }),
  };

  globalAny.DriveApp = {
    Access: DRIVE_ACCESS,
    Permission: DRIVE_PERMISSION,
    getFolderById: vi.fn((id: string) => {
      const existing = folderById.get(id);
      if (existing) {
        return wrapDriveFolder(existing);
      }
      if (id === "folder-abc") {
        return rootFolder;
      }
      throw new Error(`Folder not found: ${id}`);
    }),
    getFoldersByName: vi.fn((name: string) => {
      const matches = name === rootFolderState.name ? [] : [];
      let idx = 0;
      return {
        hasNext: () => idx < matches.length,
        next: () => {
          idx += 1;
          return rootFolder;
        },
      };
    }),
    createFolder: vi.fn(() => rootFolder),
  };

  globalAny.Drive = {
    Files: {
      remove: vi.fn((fileId: string) => {
        if (opts?.driveRemoveHandler) {
          opts.driveRemoveHandler(fileId);
          return;
        }
        const f = fileById.get(fileId);
        if (!f || f.removed) {
          throw new Error(`File not found: ${fileId}`);
        }
        f.removed = true;
      }),
    },
  };

  globalAny.UrlFetchApp = {
    fetch: vi.fn((url: string, params?: Record<string, unknown>) => {
      if (opts?.urlFetchHandler) {
        return opts.urlFetchHandler(url, params);
      }
      return {
        getResponseCode: () => 200,
        getContentText: () => JSON.stringify({ success: true }),
      };
    }),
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

  globalAny.Session = {
    getActiveUser: vi.fn(() => {
      if (opts?.sessionThrows) {
        throw new Error("Session unavailable");
      }
      return {
        getEmail: () => opts?.activeUserEmail ?? "admin@temuwaktu.example",
      };
    }),
  };

  interface MockTriggerEntry {
    id: string;
    handlerFunction: string;
    everyDays?: number;
    atHour?: number;
    obj: {
      getUniqueId: () => string;
      getHandlerFunction: () => string;
    };
  }
  let triggerCounter = 0;
  const triggers: MockTriggerEntry[] = (opts?.initialTriggers ?? []).map(
    (t) => {
      triggerCounter += 1;
      const id = `trg-${triggerCounter}`;
      return {
        id,
        handlerFunction: t.handlerFunction,
        everyDays: t.everyDays,
        atHour: t.atHour,
        obj: {
          getUniqueId: () => id,
          getHandlerFunction: () => t.handlerFunction,
        },
      };
    },
  );

  globalAny.ScriptApp = {
    getProjectTriggers: vi.fn(() => triggers.map((t) => t.obj)),
    deleteTrigger: vi.fn((trigger: { getUniqueId?: () => string }) => {
      const targetId = trigger.getUniqueId?.();
      const idx = triggers.findIndex((t) => t.id === targetId || t.obj === trigger);
      if (idx >= 0) {
        triggers.splice(idx, 1);
      }
    }),
    newTrigger: vi.fn((functionName: string) => {
      let daysVal: number | undefined;
      let hourVal: number | undefined;
      const clockBuilder = {
        everyDays: vi.fn((n: number) => {
          daysVal = n;
          return clockBuilder;
        }),
        atHour: vi.fn((h: number) => {
          hourVal = h;
          return clockBuilder;
        }),
        create: vi.fn(() => {
          triggerCounter += 1;
          const id = `trg-${triggerCounter}`;
          const entry: MockTriggerEntry = {
            id,
            handlerFunction: functionName,
            everyDays: daysVal,
            atHour: hourVal,
            obj: {
              getUniqueId: () => id,
              getHandlerFunction: () => functionName,
            },
          };
          triggers.push(entry);
          return entry.obj;
        }),
      };
      return {
        timeBased: vi.fn(() => clockBuilder),
      };
    }),
  };

  return {
    props,
    sheets,
    cacheMap,
    lockObj,
    spreadsheetObj,
    rootFolder,
    rootFolderState,
    folderById,
    fileById,
    newBlobCalls,
    callLog,
    uiObj,
    createdMenus,
    alertCalls,
    promptCalls,
    triggers,
    pushAlertButton: (btn: "OK" | "CANCEL" | "YES" | "NO" | "CLOSE") => {
      alertQueue.push(btn);
    },
    pushPromptResponse: (button: "OK" | "CANCEL" | "CLOSE", text: string) => {
      promptQueue.push({ button, text });
    },
    setActiveSelection: (next: { sheetName: string; row: number } | null) => {
      activeSelection = next;
    },
  };
}

function createEmptyDbSheets(): Record<string, MockSheetState> {
  const sheets: Record<string, MockSheetState> = {};
  for (const schema of SHEET_SCHEMAS) {
    sheets[schema.name] = createMockSheet(schema.name, [[...schema.headers]]);
  }
  return sheets;
}

describe("Integrasi Layanan Apps Script (Fase 1 & Fase 2)", () => {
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
    delete globalAny.Drive;
    delete globalAny.UrlFetchApp;
    delete globalAny.CacheService;
    delete globalAny.ContentService;
    delete globalAny.Logger;
    delete globalAny.Session;
    delete globalAny.ScriptApp;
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

    it("getAdminSecret membaca ADMIN_SECRET tanpa fallback hardcoded dan menolak kosong/pendek", async () => {
      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: VALID_SECRET } });
      const { getAdminSecret } = await import("../src/auth");
      expect(getAdminSecret()).toBe(VALID_SECRET);

      setupGasGlobals({ scriptProperties: {} });
      expect(() => getAdminSecret()).toThrow(/ADMIN_SECRET/);

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: "" } });
      expect(() => getAdminSecret()).toThrow(/ADMIN_SECRET/);

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: "   " } });
      expect(() => getAdminSecret()).toThrow(/ADMIN_SECRET/);

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: "pendek" } });
      expect(() => getAdminSecret()).toThrow(/ADMIN_SECRET/);
    });

    it("getOptionalAdminSecret mengembalikan null bila belum disetel/kosong dan melempar bila < 16 karakter", async () => {
      setupGasGlobals({ scriptProperties: {} });
      const { getOptionalAdminSecret } = await import("../src/auth");
      expect(getOptionalAdminSecret()).toBeNull();

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: "" } });
      expect(getOptionalAdminSecret()).toBeNull();

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: "   " } });
      expect(getOptionalAdminSecret()).toBeNull();

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: "pendek" } });
      expect(() => getOptionalAdminSecret()).toThrow(/ADMIN_SECRET/);

      setupGasGlobals({ scriptProperties: { ADMIN_SECRET: VALID_SECRET } });
      expect(getOptionalAdminSecret()).toBe(VALID_SECRET);
    });

    it("getOptionalSiteUrl menerima http(s):// dengan trim + hapus trailing slash dan menolak skema tidak aman", async () => {
      setupGasGlobals({ scriptProperties: {} });
      const { getOptionalSiteUrl } = await import("../src/auth");
      expect(getOptionalSiteUrl()).toBe("");

      setupGasGlobals({ scriptProperties: { SITE_URL: "  https://gift.example.com///  " } });
      expect(getOptionalSiteUrl()).toBe("https://gift.example.com");

      setupGasGlobals({ scriptProperties: { SITE_URL: "HTTP://localhost:3000/" } });
      expect(getOptionalSiteUrl()).toBe("HTTP://localhost:3000");

      setupGasGlobals({ scriptProperties: { SITE_URL: "javascript:alert(1)" } });
      expect(getOptionalSiteUrl()).toBe("");

      setupGasGlobals({ scriptProperties: { SITE_URL: "data:text/html,<script>alert(1)</script>" } });
      expect(getOptionalSiteUrl()).toBe("");

      setupGasGlobals({ scriptProperties: { SITE_URL: "ftp://files.example.com" } });
      expect(getOptionalSiteUrl()).toBe("");

      setupGasGlobals({ scriptProperties: { SITE_URL: "file:///etc/passwd" } });
      expect(getOptionalSiteUrl()).toBe("");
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

    it("getOrCreateRootFolder dan getOrCreateChildFolder melewati folder berstatus isTrashed() === true lalu memilih folder aktif atau membuat baru", async () => {
      setupGasGlobals({ scriptProperties: {} });
      const globalAny = globalThis as Record<string, unknown>;

      const makeMockFolder = (id: string, name: string, trashed: boolean, children: Record<string, unknown[]> = {}) => {
        const createdChildren: string[] = [];
        return {
          getId: () => id,
          getName: () => name,
          isTrashed: () => trashed,
          getFoldersByName: vi.fn((childName: string) => {
            const list = children[childName] ?? [];
            let i = 0;
            return {
              hasNext: () => i < list.length,
              next: () => list[i++],
            };
          }),
          createFolder: vi.fn((childName: string) => {
            createdChildren.push(childName);
            return makeMockFolder(`new-${childName}`, childName, false);
          }),
          createFile: vi.fn(() => ({
            getId: () => "new-file-id",
            setSharing: vi.fn(),
          })),
          setSharing: vi.fn(),
          createdChildren,
        };
      };

      const trashedRoot = makeMockFolder("root-trashed", "Temu Waktu Gift", true);
      const trashedOrderFolder = makeMockFolder("ord-trashed", "TW-TRASH01", true);
      const activeOrderFolder = makeMockFolder("ord-active", "TW-TRASH01", false);
      const trashedOrdersParent = makeMockFolder("orders-trashed", "orders", true);
      const activeOrdersParent = makeMockFolder("orders-active", "orders", false, {
        "TW-TRASH01": [trashedOrderFolder, activeOrderFolder],
        "TW-ONLYTRASH": [trashedOrderFolder],
      });
      const activeRoot = makeMockFolder("root-active", "Temu Waktu Gift", false, {
        orders: [trashedOrdersParent, activeOrdersParent],
      });

      const createFolderSpy = vi.fn(() => makeMockFolder("root-created", "Temu Waktu Gift", false));
      let rootCandidates = [trashedRoot, activeRoot];
      (globalAny.DriveApp as Record<string, unknown>).getFoldersByName = vi.fn(() => {
        let i = 0;
        return {
          hasNext: () => i < rootCandidates.length,
          next: () => rootCandidates[i++],
        };
      });
      (globalAny.DriveApp as Record<string, unknown>).createFolder = createFolderSpy;

      const driveMod = await import("../src/drive");

      // Root: melewati trashedRoot dan memilih activeRoot
      const pickedRoot = driveMod.getOrCreateRootFolder();
      expect(pickedRoot.getId()).toBe("root-active");
      expect(createFolderSpy).not.toHaveBeenCalled();

      // Child: melewati trashedOrdersParent & trashedOrderFolder lalu memilih activeOrderFolder
      const store = driveMod.createDriveOrderStore();
      const savedActive = store.saveOrderPhoto({
        orderCode: "TW-TRASH01",
        filename: "foto.jpg",
        mime: "image/jpeg",
        bytes: new Uint8Array(VALID_JPEG_BYTES),
      });
      expect(savedActive.folderId).toBe("ord-active");
      expect(activeOrdersParent.createFolder).not.toHaveBeenCalled();

      // Child: bila hanya ada folder trashed, buat folder baru
      const savedNew = store.saveOrderPhoto({
        orderCode: "TW-ONLYTRASH",
        filename: "foto2.jpg",
        mime: "image/jpeg",
        bytes: new Uint8Array(VALID_JPEG_BYTES),
      });
      expect(savedNew.folderId).toBe("new-TW-ONLYTRASH");
      expect(activeOrdersParent.createFolder).toHaveBeenCalledWith("TW-ONLYTRASH");

      // Root: bila hanya ada folder trashed, buat root baru
      rootCandidates = [trashedRoot];
      const createdRoot = driveMod.getOrCreateRootFolder();
      expect(createdRoot.getId()).toBe("root-created");
      expect(createFolderSpy).toHaveBeenCalledWith("Temu Waktu Gift");
    });

    it("listDriveInventoryForReconciliation memindai orders/ dan payment-proofs/ secara read-only tanpa createFolder, melewati isTrashed(), dan tidak pernah mengembalikan folder inti", async () => {
      // 1. Bila root belum ada dan DRIVE_ROOT_FOLDER_ID kosong -> kembalikan [] tanpa memanggil createFolder
      const emptyEnv = setupGasGlobals({ scriptProperties: {} });
      const driveModEmpty = await import("../src/drive");
      expect(driveModEmpty.listDriveInventoryForReconciliation()).toEqual([]);
      expect(emptyEnv.rootFolderState.folders.size).toBe(0);
      expect((DriveApp.createFolder as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();

      // 2. Root ada via DRIVE_ROOT_FOLDER_ID, berisi orders/ & payment-proofs/ dengan item aktif & item trashed
      vi.resetModules();
      const env = setupGasGlobals({
        scriptProperties: { DRIVE_ROOT_FOLDER_ID: "mock-root-folder" },
      });
      const createFolderSpy = vi.spyOn(DriveApp, "createFolder");

      const rootFolder = DriveApp.getFolderById("mock-root-folder");
      const ordersFolder = rootFolder.createFolder("orders");
      const proofsFolder = rootFolder.createFolder("payment-proofs");

      const activeOrderFolder = ordersFolder.createFolder("TW-ACTV1234");
      const activePhotoBlob = Utilities.newBlob([1, 2, 3], "image/jpeg", "foto-aktif.jpg");
      const activePhoto = activeOrderFolder.createFile(activePhotoBlob);
      const trashedPhotoBlob = Utilities.newBlob([4, 5, 6], "image/jpeg", "foto-sampah.jpg");
      const trashedPhoto = activeOrderFolder.createFile(trashedPhotoBlob);
      const trashedPhotoState = env.fileById.get(trashedPhoto.getId());
      if (trashedPhotoState) {
        trashedPhotoState.trashed = true;
      }

      const trashedOrderFolder = ordersFolder.createFolder("TW-TRSH9999");
      const trashedOrderFolderState = env.folderById.get(trashedOrderFolder.getId());
      if (trashedOrderFolderState) {
        trashedOrderFolderState.trashed = true;
      }
      const insideTrashedFolderBlob = Utilities.newBlob([7, 8], "image/jpeg", "dalam-sampah.jpg");
      trashedOrderFolder.createFile(insideTrashedFolderBlob);

      const proofActiveBlob = Utilities.newBlob([9, 10], "image/png", "bukti-aktif.png");
      const proofActive = proofsFolder.createFile(proofActiveBlob);
      const proofTrashedBlob = Utilities.newBlob([11, 12], "image/png", "bukti-sampah.png");
      const proofTrashed = proofsFolder.createFile(proofTrashedBlob);
      const proofTrashedState = env.fileById.get(proofTrashed.getId());
      if (proofTrashedState) {
        proofTrashedState.trashed = true;
      }

      createFolderSpy.mockClear();
      // Pastikan listDriveInventoryForReconciliation tidak memanggil createFolder di root maupun subfolder
      const driveMod = await import("../src/drive");
      const rootCreateBefore = (env.rootFolder.createFolder as ReturnType<typeof vi.fn>).mock.calls.length;
      const inventory = driveMod.listDriveInventoryForReconciliation();
      const rootCreateAfter = (env.rootFolder.createFolder as ReturnType<typeof vi.fn>).mock.calls.length;
      expect(rootCreateAfter).toBe(rootCreateBefore);
      expect(createFolderSpy).not.toHaveBeenCalled();

      expect(inventory).toEqual([
        {
          driveFileId: activeOrderFolder.getId(),
          name: "TW-ACTV1234",
          area: "order_folder",
          orderCodeHint: "TW-ACTV1234",
        },
        {
          driveFileId: activePhoto.getId(),
          name: "foto-aktif.jpg",
          area: "order_photo",
          orderCodeHint: "TW-ACTV1234",
          parentFolderId: activeOrderFolder.getId(),
        },
        {
          driveFileId: proofActive.getId(),
          name: "bukti-aktif.png",
          area: "payment_proof",
        },
      ]);

      // Tidak boleh pernah menyertakan folder inti root, orders, atau payment-proofs
      const emittedIds = new Set(inventory.map((item) => item.driveFileId));
      expect(emittedIds.has(env.rootFolderState.id)).toBe(false);
      expect(emittedIds.has(ordersFolder.getId())).toBe(false);
      expect(emittedIds.has(proofsFolder.getId())).toBe(false);

      const protectedIds = driveMod.getProtectedDriveFolderIds();
      expect(protectedIds).toContain(env.rootFolderState.id);
      expect(protectedIds).toContain(ordersFolder.getId());
      expect(protectedIds).toContain(proofsFolder.getId());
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
        manageTokenHash: "",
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
        publicId: "pidlegacy0001",
        driveFolderId: "",
        adminPreviewLink: "",
      });

      expect(repo.findPhotoAssetsByOrderCode("TW-OLD12345")).toEqual([
        {
          assetId: "ast_1",
          orderCode: "TW-OLD12345",
          kind: "photo",
          driveFileId: "drv_ok_1",
          mime: "image/jpeg",
          sizeBytes: 2048,
          createdAt: "",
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
      expect(openOrder).toMatchObject({
        orderCode: "TW-DEMO0001",
        templateId: "birthday-story",
        status: "active",
        publicId: "demo-sari-bimo",
      });
      expect(lockedOrder).toMatchObject({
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

    it("seedDefaultMusicTracks memakai LockService, mengisi 2 lagu default saat Music kosong, dan idempoten saat dipanggil ulang", async () => {
      const sheets = createEmptyDbSheets();
      const customTrack = [
        "trk_custom",
        "Lagu Khusus",
        "Pengguna",
        "CC0",
        "https://creativecommons.org/publicdomain/zero/1.0/",
        "/music/khusus.mp3",
        "Tenang",
        30,
        true,
      ];
      sheets.Music.rows.push(customTrack);

      const { lockObj } = setupGasGlobals({ sheets, lockAcquired: true });
      const { seedDefaultMusicTracks, createSheetsRepository } = await import(
        "../src/sheets"
      );

      const firstRun = seedDefaultMusicTracks();
      expect(firstRun.ok).toBe(true);
      expect(firstRun.added).toBe(2);
      expect(firstRun.skipped).toEqual([]);
      expect(typeof firstRun.timestamp).toBe("string");
      expect(lockObj.tryLock).toHaveBeenCalledWith(15_000);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);

      expect(sheets.Music.rows).toHaveLength(4);
      expect(sheets.Music.rows[1]).toEqual(customTrack);

      const repo = createSheetsRepository();
      const tracks = repo.listActiveMusicTracks();
      expect(tracks.map((t) => t.trackId)).toEqual([
        "trk_custom",
        "tw-hangat-senja",
        "tw-langkah-manis",
      ]);

      const secondRun = seedDefaultMusicTracks();
      expect(secondRun.ok).toBe(true);
      expect(secondRun.added).toBe(0);
      expect(secondRun.skipped).toEqual(["tw-hangat-senja", "tw-langkah-manis"]);
      expect(sheets.Music.rows).toHaveLength(4);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(2);
    });

    it("seedDefaultMusicTracks melempar SERVER_BUSY bila LockService gagal dan diekspor dari Code.ts", async () => {
      const sheets = createEmptyDbSheets();
      setupGasGlobals({ sheets, lockAcquired: false });
      const { seedDefaultMusicTracks } = await import("../src/Code");
      expect(() => seedDefaultMusicTracks()).toThrow(/SERVER_BUSY/);
    });

    it("seedDefaultMusicTracks hanya menambah track yang belum ada (partial seed) dan menolak bila tab Music belum ada", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Music.rows.push([
        "tw-hangat-senja",
        "Hangat Senja",
        "Temu Waktu Studio",
        "CC0 1.0 / Orisinal Temu Waktu Gift",
        "https://creativecommons.org/publicdomain/zero/1.0/",
        "/music/hangat-senja.mp3",
        "Hangat & Tenang",
        16,
        true,
      ]);

      setupGasGlobals({ sheets, lockAcquired: true });
      const { seedDefaultMusicTracks } = await import("../src/sheets");
      const partial = seedDefaultMusicTracks();
      expect(partial.added).toBe(1);
      expect(partial.skipped).toEqual(["tw-hangat-senja"]);
      expect(sheets.Music.rows).toHaveLength(3);
      expect(sheets.Music.rows[2][0]).toBe("tw-langkah-manis");

      delete sheets.Music;
      expect(() => seedDefaultMusicTracks()).toThrow(/Tab Music belum tersedia/);
    });
  });

  describe("Code.ts — doGet, doPost, CacheService", () => {
    it("doGet ?action=ping mengembalikan phase: 4 dan menolak action lain", async () => {
      setupGasGlobals();
      const { doGet } = await import("../src/Code");

      const pingOut = JSON.parse(
        doGet({ parameter: { action: "ping" } } as unknown as GoogleAppsScript.Events.DoGet).getContent(),
      );
      expect(pingOut.ok).toBe(true);
      expect(pingOut.data.phase).toBe(4);
      expect(pingOut.data.method).toBe("GET");

      const badOut = JSON.parse(
        doGet({ parameter: { action: "getGift" } } as unknown as GoogleAppsScript.Events.DoGet).getContent(),
      );
      expect(badOut.ok).toBe(false);
      expect(badOut.error.code).toBe("INVALID_INPUT");
    });

    it("doPost merutekan ping, getPublicConfig, getGift, unlock, view, report dan menolak action unknown/spike", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(
        ["price_idr", "35000"],
        ["admin_wa", "6281234567890"],
        ["qris_url", "https://example.test/qris.png"],
        ["pay_instructions", "Transfer sesuai nominal dan kirim bukti."],
        ["terms_version", "2026-12-v1"],
        ["active_days", "365"],
        ["draft_days", "7"],
        ["grace_days", "30"],
      );
      sheets.Templates.rows.push([
        "birthday-story",
        "Birthday Story",
        "Kejutan ulang tahun",
        1,
        true,
        1,
      ]);
      sheets.Music.rows.push(
        [
          "trk_pagi",
          "Pagi Hangat",
          "Studio Fiktif",
          "CC0",
          "https://example.test/cc0",
          "/music/pagi-hangat.mp3",
          "hangat",
          120,
          true,
        ],
        [
          "trk_nonaktif",
          "Lagu Nonaktif",
          "Studio Fiktif",
          "CC0",
          "https://example.test/cc0-off",
          "/music/nonaktif.mp3",
          "tenang",
          90,
          false,
        ],
      );

      const { cacheMap, callLog } = setupGasGlobals({
        sheets,
        scriptProperties: {
          HMAC_SECRET: VALID_SECRET,
          TURNSTILE_SECRET: "ts-secret-demo",
        },
        urlFetchHandler: () => ({
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({ success: true }),
        }),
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
      expect(pingRes.data.phase).toBe(4);

      const cfgRes = post({ action: "getPublicConfig" });
      expect(cfgRes.ok).toBe(true);
      expect(cfgRes.data).toMatchObject({
        priceIdr: 35000,
        adminWa: "6281234567890",
        qrisUrl: "https://example.test/qris.png",
        payInstructions: "Transfer sesuai nominal dan kirim bukti.",
        termsVersion: "2026-12-v1",
        activeDays: 365,
        draftDays: 7,
        graceDays: 30,
      });
      expect(cfgRes.data.musicTracks).toHaveLength(1);
      expect(cfgRes.data.musicTracks[0].trackId).toBe("trk_pagi");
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

      // Verifikasi baris tab Gifts mencatat view_count, first_viewed_at, last_viewed_at
      const openGiftRow = sheets.Gifts.rows.find((r) => r[0] === "demo-sari-bimo");
      expect(openGiftRow).toBeDefined();
      expect(openGiftRow![11]).toBe(1);
      expect(typeof openGiftRow![12]).toBe("string");
      expect(String(openGiftRow![12]).length).toBeGreaterThan(0);
      expect(openGiftRow![13]).toBe(openGiftRow![12]);

      // Dedupe 30 menit untuk viewerKey sama tidak menambah view_count
      const dupViewRes = post({
        action: "view",
        publicId: "demo-sari-bimo",
        viewerKey: "viewer-abc",
      });
      expect(dupViewRes).toEqual({ ok: true, data: { counted: false } });
      expect(openGiftRow![11]).toBe(1);

      // Action report: simpan ke tab Reports & kunci LockService berurutan (TIDAK bersarang)
      callLog.length = 0;
      const reportRes = post({
        action: "report",
        publicId: "demo-sari-bimo",
        reason: "unauthorized_photo",
        note: "Foto diunggah tanpa izin",
        turnstileToken: "ts-token-ok",
      });
      expect(reportRes.ok).toBe(true);
      expect(reportRes.data.reportId).toMatch(
        /^rpt_[23456789abcdefghjkmnpqrstuvwxyz]{12}$/,
      );
      expect(reportRes.data.status).toBe("open");
      expect(typeof reportRes.data.createdAt).toBe("string");
      expect(sheets.Reports.rows).toHaveLength(2);
      expect(sheets.Reports.rows[1]).toEqual([
        reportRes.data.reportId,
        "demo-sari-bimo",
        "unauthorized_photo",
        "Foto diunggah tanpa izin",
        "open",
        reportRes.data.createdAt,
      ]);
      // Urutan LockService: lock 1 (rate limit per-gift) -> release -> lock 2 (rate limit global) -> release -> lock 3 (addReportRecord) -> setValues -> release
      expect(callLog).toEqual([
        "tryLock",
        "releaseLock",
        "tryLock",
        "releaseLock",
        "tryLock",
        "setValues:Reports",
        "releaseLock",
      ]);

      const unknownRes = post({ action: "spike_latency" });
      expect(unknownRes).toEqual({
        ok: false,
        error: {
          code: "INVALID_INPUT",
          message: "Action tidak dikenali.",
        },
      });
    });

    it("doPost action view mengabaikan gift suspended dan expired tanpa menulis ke tab Gifts", async () => {
      const sheets = createEmptyDbSheets();
      const futureIso = new Date(Date.now() + 30 * 86_400_000).toISOString();
      const pastIso = new Date(Date.now() - 86_400_000).toISOString();
      sheets.Orders.rows.push(
        [
          "TW-SUSP0001",
          "birthday-story",
          "active",
          "hash1",
          "Pembeli 1",
          "628111111111",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          pastIso,
          pastIso,
          "pidsusp00001",
          "",
          "",
        ],
        [
          "TW-EXPD0002",
          "birthday-story",
          "active",
          "hash2",
          "Pembeli 2",
          "628222222222",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          pastIso,
          pastIso,
          "pidexpd00002",
          "",
          "",
        ],
      );
      sheets.Gifts.rows.push(
        [
          "pidsusp00001",
          "TW-SUSP0001",
          "slug-susp-1",
          "{}",
          "{}",
          "",
          "",
          "",
          pastIso,
          futureIso,
          true,
          0,
          "",
          "",
        ],
        [
          "pidexpd00002",
          "TW-EXPD0002",
          "slug-expd-2",
          "{}",
          "{}",
          "",
          "",
          "",
          pastIso,
          pastIso,
          false,
          0,
          "",
          "",
        ],
      );

      setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
      });
      const { doPost } = await import("../src/Code");
      const post = (payload: Record<string, unknown>) =>
        JSON.parse(
          doPost({
            postData: { contents: JSON.stringify(payload) },
          } as GoogleAppsScript.Events.DoPost).getContent(),
        );

      expect(
        post({ action: "view", publicId: "pidsusp00001", viewerKey: "vk_1" }),
      ).toEqual({ ok: true, data: { counted: false } });
      expect(
        post({ action: "view", publicId: "pidexpd00002", viewerKey: "vk_2" }),
      ).toEqual({ ok: true, data: { counted: false } });
      expect(sheets.Gifts.setValuesCalls).toHaveLength(0);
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

    it("createGasCacheStore().withLock memakai LockService.getScriptLock().tryLock(3_000) + releaseLock() dan melempar SERVER_BUSY bila gagal", async () => {
      const { lockObj } = setupGasGlobals({ lockAcquired: true });
      const { createGasCacheStore } = await import("../src/Code");
      const cache = createGasCacheStore();

      expect(typeof cache.withLock).toBe("function");
      const result = cache.withLock!(() => "ok-locked");
      expect(result).toBe("ok-locked");
      expect(lockObj.tryLock).toHaveBeenCalledWith(3_000);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);

      expect(() =>
        cache.withLock!(() => {
          throw new Error("boom");
        }),
      ).toThrow("boom");
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(2);

      const busyEnv = setupGasGlobals({ lockAcquired: false });
      const busyCache = createGasCacheStore();
      expect(() => busyCache.withLock!(() => "unreachable")).toThrow("SERVER_BUSY");
      expect(busyEnv.lockObj.tryLock).toHaveBeenCalledWith(3_000);
      expect(busyEnv.lockObj.releaseLock).not.toHaveBeenCalled();
    });
  });

  describe("turnstile.ts — verifyTurnstileToken & createTurnstileVerifier", () => {
    it("melakukan bypass (true) saat TURNSTILE_SECRET kosong tanpa memanggil UrlFetchApp", async () => {
      setupGasGlobals({ scriptProperties: {} });
      const { verifyTurnstileToken, createTurnstileVerifier } = await import(
        "../src/turnstile"
      );

      expect(verifyTurnstileToken("")).toBe(true);
      expect(verifyTurnstileToken("token-apapun")).toBe(true);
      expect(createTurnstileVerifier().verify("")).toEqual({ ok: true });
      expect(
        (globalThis as unknown as { UrlFetchApp: { fetch: ReturnType<typeof vi.fn> } }).UrlFetchApp
          .fetch,
      ).not.toHaveBeenCalled();
    });

    it("fail-closed (false) saat TURNSTILE_SECRET aktif namun token kosong atau UrlFetchApp gagal/success:false", async () => {
      setupGasGlobals({
        scriptProperties: { TURNSTILE_SECRET: "turnstile-secret-uji" },
        urlFetchHandler: () => ({
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({ success: false }),
        }),
      });
      const { verifyTurnstileToken } = await import("../src/turnstile");

      // Token kosong -> fail-closed tanpa fetch
      expect(verifyTurnstileToken("   ")).toBe(false);
      const fetchMock = (
        globalThis as unknown as { UrlFetchApp: { fetch: ReturnType<typeof vi.fn> } }
      ).UrlFetchApp.fetch;
      expect(fetchMock).not.toHaveBeenCalled();

      // Token > 2048 karakter -> fail-closed tanpa fetch
      expect(verifyTurnstileToken("a".repeat(2049))).toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();

      // Respons success: false -> fail-closed
      expect(verifyTurnstileToken("tok-invalid")).toBe(false);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      // UrlFetchApp melempar error jaringan -> fail-closed
      setupGasGlobals({
        scriptProperties: { TURNSTILE_SECRET: "turnstile-secret-uji" },
        urlFetchHandler: () => {
          throw new Error("Network timeout");
        },
      });
      expect(verifyTurnstileToken("tok-net-err")).toBe(false);
    });

    it("mengembalikan true saat TURNSTILE_SECRET aktif dan UrlFetchApp mengembalikan success:true", async () => {
      setupGasGlobals({
        scriptProperties: { TURNSTILE_SECRET: "turnstile-secret-uji" },
        urlFetchHandler: () => ({
          getResponseCode: () => 200,
          getContentText: () => JSON.stringify({ success: true }),
        }),
      });
      const { verifyTurnstileToken, createTurnstileVerifier } = await import(
        "../src/turnstile"
      );

      expect(verifyTurnstileToken("tok-valid-123")).toBe(true);
      expect(createTurnstileVerifier().verify("tok-valid-123")).toEqual({ ok: true });
      const fetchMock = (
        globalThis as unknown as { UrlFetchApp: { fetch: ReturnType<typeof vi.fn> } }
      ).UrlFetchApp.fetch;
      expect(fetchMock).toHaveBeenCalledWith(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        expect.objectContaining({
          method: "post",
          payload: {
            secret: "turnstile-secret-uji",
            response: "tok-valid-123",
          },
        }),
      );
    });
  });

  describe("drive.ts — createDriveOrderStore", () => {
    it("saveOrderPhoto membuat/memakai orders/<orderCode>, mengonversi byte bertanda, dan setSharing ANYONE_WITH_LINK VIEW", async () => {
      const env = setupGasGlobals();
      const { createDriveOrderStore } = await import("../src/drive");
      const drive = createDriveOrderStore();

      const first = drive.saveOrderPhoto({
        orderCode: "TW-ABCD2345",
        filename: "ast_1-foto.jpg",
        mime: "image/jpeg",
        bytes: new Uint8Array(VALID_JPEG_BYTES),
      });

      expect(first.driveFileId).toBeTruthy();
      expect(first.folderId).toBeTruthy();

      const ordersParent = env.rootFolderState.folders.get("orders");
      expect(ordersParent).toBeDefined();
      expect(ordersParent?.sharingHistory).toEqual([]);
      expect(env.rootFolderState.sharingHistory).toEqual([]);

      const orderFolder = ordersParent?.folders.get("TW-ABCD2345");
      expect(orderFolder).toBeDefined();
      expect(orderFolder?.id).toBe(first.folderId);
      expect(orderFolder?.sharingHistory).toContainEqual({
        access: DRIVE_ACCESS.ANYONE_WITH_LINK,
        permission: DRIVE_PERMISSION.VIEW,
      });

      const savedFile = env.fileById.get(first.driveFileId);
      expect(savedFile?.sharingHistory).toContainEqual({
        access: DRIVE_ACCESS.ANYONE_WITH_LINK,
        permission: DRIVE_PERMISSION.VIEW,
      });

      // Verifikasi signed-byte conversion (-128..127) untuk Utilities.newBlob
      expect(env.newBlobCalls).toHaveLength(1);
      const blobBytes = env.newBlobCalls[0].data as number[];
      expect(blobBytes.every((b) => Number.isInteger(b) && b >= -128 && b <= 127)).toBe(true);
      expect(blobBytes.map((b) => b & 0xff)).toEqual(VALID_JPEG_BYTES);

      // Unggahan kedua dengan existingFolderId memakai folder yang sama
      const second = drive.saveOrderPhoto({
        orderCode: "TW-ABCD2345",
        existingFolderId: first.folderId,
        filename: "ast_2-foto.png",
        mime: "image/png",
        bytes: new Uint8Array(VALID_PNG_BYTES),
      });
      expect(second.folderId).toBe(first.folderId);
      expect(orderFolder?.files).toHaveLength(2);
    });

    it("savePaymentProof menyimpan ke payment-proofs/ dengan PRIVATE NONE pada folder dan file", async () => {
      const env = setupGasGlobals();
      const { createDriveOrderStore } = await import("../src/drive");
      const drive = createDriveOrderStore();

      const res = drive.savePaymentProof({
        orderCode: "TW-ABCD2345",
        filename: "TW-ABCD2345-bukti.png",
        mime: "image/png",
        bytes: new Uint8Array(VALID_PNG_BYTES),
      });

      expect(res.driveFileId).toBeTruthy();
      const proofsFolder = env.rootFolderState.folders.get("payment-proofs");
      expect(proofsFolder).toBeDefined();
      expect(proofsFolder?.sharingHistory).toEqual([
        { access: DRIVE_ACCESS.PRIVATE, permission: DRIVE_PERMISSION.NONE },
      ]);

      const proofFile = env.fileById.get(res.driveFileId);
      expect(proofFile?.sharingHistory).toEqual([
        { access: DRIVE_ACCESS.PRIVATE, permission: DRIVE_PERMISSION.NONE },
      ]);
    });

    it("removeFilePermanently memanggil Drive.Files.remove dan aman pada 404 tetapi melempar error non-404", async () => {
      const env = setupGasGlobals();
      const { createDriveOrderStore } = await import("../src/drive");
      const drive = createDriveOrderStore();

      const saved = drive.saveOrderPhoto({
        orderCode: "TW-ABCD2345",
        filename: "ast_del-foto.jpg",
        mime: "image/jpeg",
        bytes: new Uint8Array(VALID_JPEG_BYTES),
      });

      drive.removeFilePermanently(saved.driveFileId);
      expect(env.fileById.get(saved.driveFileId)?.removed).toBe(true);

      // Panggil ulang (sudah terhapus / 404) -> tidak melempar error
      expect(() => drive.removeFilePermanently(saved.driveFileId)).not.toThrow();

      // Error non-404 -> tetap dilempar
      setupGasGlobals({
        driveRemoveHandler: () => {
          throw new Error("503 Service Unavailable");
        },
      });
      expect(() => drive.removeFilePermanently("any-id")).toThrow(/503/);
    });

    it("removeFilePermanently saat globalThis.Drive di-delete melempar Error('Drive Advanced Service belum aktif.') dan BUKAN ReferenceError", async () => {
      setupGasGlobals();
      delete (globalThis as Record<string, unknown>).Drive;
      const { createDriveOrderStore } = await import("../src/drive");
      const drive = createDriveOrderStore();

      let caught: unknown;
      try {
        drive.removeFilePermanently("drv-123");
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(Error);
      expect(caught).not.toBeInstanceOf(ReferenceError);
      expect((caught as Error).message).toBe("Drive Advanced Service belum aktif.");
    });
  });

  describe("sheets.ts — Fase 2 OrderRepository (LockService, batch, findGiftByCustomSlug)", () => {
    it("findGiftByCustomSlug mencocokkan custom_slug DAN public_id (case-insensitive), termasuk demo, dan mengabaikan order deleted", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Orders.rows.push(
        [
          "TW-DEMO0001",
          "birthday-story",
          "active",
          "",
          "Pembuat Demo",
          "",
          0,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "demo-sari-bimo",
          "",
          "",
        ],
        [
          "TW-DELETED1",
          "birthday-story",
          "deleted",
          "hash",
          "",
          "",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "pid-terhapus",
          "",
          "",
        ],
        [
          "TW-ACTV2345",
          "birthday-story",
          "draft",
          "hash2",
          "Dina",
          "628123",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
        ],
      );
      sheets.Gifts.rows.push(
        [
          "demo-sari-bimo",
          "TW-DEMO0001",
          "demo-sari-bimo",
          "{}",
          "{}",
          "",
          "",
          "",
          "",
          "",
          false,
          0,
          "",
          "",
        ],
        [
          "pid-terhapus",
          "TW-DELETED1",
          "slug-sudah-dihapus",
          "{}",
          "{}",
          "",
          "",
          "",
          "",
          "",
          false,
          0,
          "",
          "",
        ],
        [
          "",
          "TW-ACTV2345",
          "dina-ultah-k7p2",
          "{}",
          "{}",
          "",
          "",
          "",
          "",
          "",
          false,
          0,
          "",
          "",
        ],
        [
          "pubonly99999",
          "TW-ACTV2345",
          "",
          "{}",
          "{}",
          "",
          "",
          "",
          "",
          "",
          false,
          0,
          "",
          "",
        ],
      );

      setupGasGlobals({ sheets });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      // Cocok demo via public_id / custom_slug (case-insensitive & trimmed)
      expect(repo.findGiftByCustomSlug("  DEMO-SARI-BIMO ")?.orderCode).toBe("TW-DEMO0001");
      // Cocok draf via custom_slug
      expect(repo.findGiftByCustomSlug("Dina-Ultah-K7P2")?.orderCode).toBe("TW-ACTV2345");
      // Cocok via public_id meski custom_slug kosong
      expect(repo.findGiftByCustomSlug("PUBONLY99999")?.publicId).toBe("pubonly99999");
      // Order berstatus deleted harus diabaikan (baik lewat custom_slug maupun public_id)
      expect(repo.findGiftByCustomSlug("slug-sudah-dihapus")).toBeNull();
      expect(repo.findGiftByCustomSlug("pid-terhapus")).toBeNull();

      // Jika baris deleted mendahului baris aktif/draf dengan slug sama, tetap temukan baris non-deleted
      sheets.Gifts.rows.push([
        "",
        "TW-ACTV2345",
        "slug-sudah-dihapus",
        "{}",
        "{}",
        "",
        "",
        "",
        "",
        "",
        false,
        0,
        "",
        "",
      ]);
      expect(repo.findGiftByCustomSlug("slug-sudah-dihapus")?.orderCode).toBe("TW-ACTV2345");

      // Slug kosong
      expect(repo.findGiftByCustomSlug("   ")).toBeNull();
      // findGiftByOrderCode
      expect(repo.findGiftByOrderCode("TW-ACTV2345")?.customSlug).toBe("dina-ultah-k7p2");
    });

    it("releaseLock tetap dipanggil di blok finally walau operasi tulis melempar error", async () => {
      const sheets = createEmptyDbSheets();
      const { lockObj } = setupGasGlobals({ sheets, lockAcquired: true });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      expect(() =>
        repo.updateOrderAndGift({
          orderCode: "TW-NOTEXIST",
          orderPatch: { buyerName: "A" },
        }),
      ).toThrow();
      expect(lockObj.tryLock).toHaveBeenCalledTimes(1);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);
    });

    it("mendukung CRUD Order/Gift/Asset dengan batch getValues/setValues, deleteRow, dan LockService", async () => {
      const sheets = createEmptyDbSheets();
      const { lockObj } = setupGasGlobals({ sheets, lockAcquired: true });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      repo.createOrderWithGift({
        order: {
          orderCode: "TW-ABCD2345",
          templateId: "birthday-story",
          status: "draft",
          manageTokenHash: "hash-awal",
          buyerName: "",
          buyerWhatsapp: "",
          priceIdr: 35000,
          paymentProofFileId: "",
          paidAt: "",
          reviewedAt: "",
          rejectReason: "",
          acceptedTermsAt: "",
          draftExpiresAt: "2026-12-06T00:00:00.000Z",
          createdAt: "2026-11-29T00:00:00.000Z",
          updatedAt: "2026-11-29T00:00:00.000Z",
          publicId: "",
          driveFolderId: "",
          adminPreviewLink: "",
        },
        gift: {
          publicId: "",
          orderCode: "TW-ABCD2345",
          customSlug: "",
          contentJson: '{"recipient":{"name":""}}',
          themeJson: '{"presetId":"rose","motion":"calm"}',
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
      });
      expect(lockObj.tryLock).toHaveBeenCalledTimes(1);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);
      expect(sheets.Orders.setValuesCalls).toHaveLength(1);
      expect(sheets.Gifts.setValuesCalls).toHaveLength(1);

      repo.setOrderDriveFolderId("TW-ABCD2345", "fld_123", "2026-11-29T01:00:00.000Z");
      expect(repo.findOrderByCode("TW-ABCD2345")?.driveFolderId).toBe("fld_123");

      repo.updateOrderAndGift({
        orderCode: "TW-ABCD2345",
        orderPatch: {
          status: "awaiting_payment",
          buyerName: "Dina",
          buyerWhatsapp: "6281234567890",
          updatedAt: "2026-11-29T02:00:00.000Z",
        },
        giftPatch: {
          customSlug: "dina-ultah-2026",
          passwordHint: "Bulan lahir",
        },
      });
      expect(repo.findOrderByCode("TW-ABCD2345")?.manageTokenHash).toBe("hash-awal");
      expect(repo.findOrderByCode("TW-ABCD2345")?.buyerName).toBe("Dina");
      expect(repo.findGiftByOrderCode("TW-ABCD2345")?.customSlug).toBe("dina-ultah-2026");

      repo.addAssetRecord({
        assetId: "ast_photo1",
        orderCode: "TW-ABCD2345",
        kind: "photo",
        driveFileId: "drv_p1",
        mime: "image/jpeg",
        sizeBytes: 1200,
        createdAt: "2026-11-29T02:05:00.000Z",
      });
      expect(repo.findAssetById("ast_photo1")?.driveFileId).toBe("drv_p1");
      expect(repo.deleteAssetRecord("ast_photo1")).toBe(true);
      expect(sheets.Assets.deleteRowCalls).toEqual([2]);
      expect(repo.findAssetById("ast_photo1")).toBeNull();
      expect(repo.deleteAssetRecord("ast_tidak_ada")).toBe(false);

      repo.recordPaymentProofAndSubmitReview({
        orderCode: "TW-ABCD2345",
        asset: {
          assetId: "ast_proof1",
          orderCode: "TW-ABCD2345",
          kind: "payment_proof",
          driveFileId: "drv_proof_1",
          mime: "image/png",
          sizeBytes: 2400,
          createdAt: "2026-11-29T03:00:00.000Z",
        },
        paymentProofFileId: "drv_proof_1",
        paidAt: "2026-11-29T03:00:00.000Z",
        updatedAt: "2026-11-29T03:00:00.000Z",
      });
      const updated = repo.findOrderByCode("TW-ABCD2345");
      expect(updated?.status).toBe("in_review");
      expect(updated?.paymentProofFileId).toBe("drv_proof_1");
      expect(repo.findAssetById("ast_proof1")?.kind).toBe("payment_proof");
      expect(lockObj.tryLock).toHaveBeenCalledTimes(7);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(7);
    });

    it("seluruh operasi tulis melemparkan SERVER_BUSY bila LockService.tryLock gagal", async () => {
      const sheets = createEmptyDbSheets();
      setupGasGlobals({ sheets, lockAcquired: false });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      expect(() =>
        repo.createOrderWithGift({
          order: {
            orderCode: "TW-ABCD2345",
            templateId: "birthday-story",
            status: "draft",
            manageTokenHash: "h",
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
            publicId: "",
            driveFolderId: "",
            adminPreviewLink: "",
          },
          gift: {
            publicId: "",
            orderCode: "TW-ABCD2345",
            customSlug: "",
            contentJson: "{}",
            themeJson: "{}",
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
        }),
      ).toThrow(/SERVER_BUSY/);

      expect(() =>
        repo.updateOrderAndGift({
          orderCode: "TW-ABCD2345",
          orderPatch: { buyerName: "A" },
        }),
      ).toThrow(/SERVER_BUSY/);

      expect(() =>
        repo.setOrderDriveFolderId("TW-ABCD2345", "fld", "2026-11-29T00:00:00.000Z"),
      ).toThrow(/SERVER_BUSY/);

      expect(() =>
        repo.addAssetRecord({
          assetId: "ast_1",
          orderCode: "TW-ABCD2345",
          kind: "photo",
          driveFileId: "d1",
          mime: "image/jpeg",
          sizeBytes: 10,
          createdAt: "",
        }),
      ).toThrow(/SERVER_BUSY/);

      expect(() => repo.deleteAssetRecord("ast_1")).toThrow(/SERVER_BUSY/);

      expect(() =>
        repo.recordPaymentProofAndSubmitReview({
          orderCode: "TW-ABCD2345",
          asset: {
            assetId: "ast_p",
            orderCode: "TW-ABCD2345",
            kind: "payment_proof",
            driveFileId: "dp",
            mime: "image/png",
            sizeBytes: 10,
            createdAt: "",
          },
          paymentProofFileId: "dp",
          paidAt: "",
          updatedAt: "",
        }),
      ).toThrow(/SERVER_BUSY/);
    });

    it("melakukan escape sel formula injection saat menulis ke Orders, Gifts, dan Assets", async () => {
      const sheets = createEmptyDbSheets();
      setupGasGlobals({ sheets, lockAcquired: true });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      repo.createOrderWithGift({
        order: {
          orderCode: "TW-ESC00001",
          templateId: "birthday-story",
          status: "draft",
          manageTokenHash: "hash-1",
          buyerName: "=SUM(A1:A2)",
          buyerWhatsapp: "6281234567890",
          priceIdr: 35000,
          paymentProofFileId: "",
          paidAt: "",
          reviewedAt: "",
          rejectReason: "+IMPORTXML()",
          acceptedTermsAt: "",
          draftExpiresAt: "2026-12-06T00:00:00.000Z",
          createdAt: "2026-11-29T00:00:00.000Z",
          updatedAt: "2026-11-29T00:00:00.000Z",
          publicId: "",
          driveFolderId: "",
          adminPreviewLink: "",
        },
        gift: {
          publicId: "",
          orderCode: "TW-ESC00001",
          customSlug: "-bad-slug",
          contentJson: "@bad-content",
          themeJson: "\tbad-theme",
          passwordHash: "",
          passwordSalt: "",
          passwordHint: "  =1+1",
          activatedAt: "",
          expiresAt: "",
          isSuspended: false,
          viewCount: 0,
          firstViewedAt: "",
          lastViewedAt: "",
        },
      });

      expect(sheets.Orders.rows[1][4]).toBe("'=SUM(A1:A2)");
      expect(sheets.Orders.rows[1][10]).toBe("'+IMPORTXML()");
      expect(sheets.Gifts.rows[1][2]).toBe("'-bad-slug");
      expect(sheets.Gifts.rows[1][3]).toBe("'@bad-content");
      expect(sheets.Gifts.rows[1][4]).toBe("'\tbad-theme");
      expect(sheets.Gifts.rows[1][7]).toBe("'  =1+1");

      repo.addAssetRecord({
        assetId: "ast_esc1",
        orderCode: "TW-ESC00001",
        kind: "photo",
        driveFileId: "drv_1",
        mime: "=cmd",
        sizeBytes: 100,
        createdAt: "2026-11-29T00:00:00.000Z",
      });
      expect(sheets.Assets.rows[1][4]).toBe("'=cmd");
    });

    it("menegakkan guard CONFLICT_STATUS, CONFLICT_SLUG, dan QUOTA_EXCEEDED secara atomik di dalam LockService", async () => {
      const sheets = createEmptyDbSheets();
      setupGasGlobals({ sheets, lockAcquired: true });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      const baseOrder = (orderCode: string, status: string, publicId = "") => ({
        orderCode,
        templateId: "birthday-story",
        status,
        manageTokenHash: "hash",
        buyerName: "Raka",
        buyerWhatsapp: "6281234567890",
        priceIdr: 35000,
        paymentProofFileId: "",
        paidAt: "",
        reviewedAt: "",
        rejectReason: "",
        acceptedTermsAt: "",
        draftExpiresAt: "2026-12-06T00:00:00.000Z",
        createdAt: "2026-11-29T00:00:00.000Z",
        updatedAt: "2026-11-29T00:00:00.000Z",
        publicId,
        driveFolderId: "",
        adminPreviewLink: "",
      });
      const baseGift = (orderCode: string, customSlug: string, publicId = "") => ({
        publicId,
        orderCode,
        customSlug,
        contentJson: "{}",
        themeJson: "{}",
        passwordHash: "",
        passwordSalt: "",
        passwordHint: "",
        activatedAt: "",
        expiresAt: "",
        isSuspended: false,
        viewCount: 0,
        firstViewedAt: "",
        lastViewedAt: "",
      });

      repo.createOrderWithGift({
        order: baseOrder("TW-LOCK0001", "in_review"),
        gift: baseGift("TW-LOCK0001", "slug-milik-1"),
      });
      repo.createOrderWithGift({
        order: baseOrder("TW-LOCK0002", "draft", "pub-id-dua"),
        gift: baseGift("TW-LOCK0002", "slug-milik-2", "pub-id-dua"),
      });
      repo.createOrderWithGift({
        order: baseOrder("TW-LOCK0003", "deleted"),
        gift: baseGift("TW-LOCK0003", "slug-deleted-3"),
      });

      const orderSetsBefore = sheets.Orders.setValuesCalls.length;
      const giftSetsBefore = sheets.Gifts.setValuesCalls.length;
      const assetSetsBefore = sheets.Assets.setValuesCalls.length;

      // 1. updateOrderAndGift: CONFLICT_STATUS tanpa menulis Orders/Gifts
      expect(() =>
        repo.updateOrderAndGift({
          orderCode: "TW-LOCK0001",
          orderPatch: { buyerName: "Berubah" },
          giftPatch: { customSlug: "slug-baru" },
          guard: { allowedStatuses: ["draft", "awaiting_payment", "rejected"] },
        }),
      ).toThrow("CONFLICT_STATUS");
      expect(sheets.Orders.setValuesCalls).toHaveLength(orderSetsBefore);
      expect(sheets.Gifts.setValuesCalls).toHaveLength(giftSetsBefore);

      // 2. updateOrderAndGift: CONFLICT_SLUG untuk custom_slug & public_id milik order non-deleted lain (case-insensitive)
      expect(() =>
        repo.updateOrderAndGift({
          orderCode: "TW-LOCK0002",
          giftPatch: { customSlug: "SLUG-MILIK-1" },
          guard: {
            allowedStatuses: ["draft"],
            uniqueCustomSlug: "SLUG-MILIK-1",
          },
        }),
      ).toThrow("CONFLICT_SLUG");
      expect(() =>
        repo.updateOrderAndGift({
          orderCode: "TW-LOCK0001",
          giftPatch: { customSlug: "PUB-ID-DUA" },
          guard: {
            allowedStatuses: ["in_review"],
            uniqueCustomSlug: "PUB-ID-DUA",
          },
        }),
      ).toThrow("CONFLICT_SLUG");
      expect(sheets.Orders.setValuesCalls).toHaveLength(orderSetsBefore);
      expect(sheets.Gifts.setValuesCalls).toHaveLength(giftSetsBefore);

      // Slug milik sendiri & slug milik order deleted diizinkan
      repo.updateOrderAndGift({
        orderCode: "TW-LOCK0002",
        giftPatch: { customSlug: "slug-deleted-3" },
        guard: {
          allowedStatuses: ["draft"],
          uniqueCustomSlug: "slug-deleted-3",
        },
      });
      expect(repo.findGiftByOrderCode("TW-LOCK0002")?.customSlug).toBe("slug-deleted-3");

      // 3. recordPaymentProofAndSubmitReview: CONFLICT_STATUS bila bukan awaiting_payment
      expect(() =>
        repo.recordPaymentProofAndSubmitReview({
          orderCode: "TW-LOCK0002",
          asset: {
            assetId: "ast_proof_fail",
            orderCode: "TW-LOCK0002",
            kind: "payment_proof",
            driveFileId: "drv_pf",
            mime: "image/png",
            sizeBytes: 100,
            createdAt: "2026-11-29T01:00:00.000Z",
          },
          paymentProofFileId: "drv_pf",
          paidAt: "2026-11-29T01:00:00.000Z",
          updatedAt: "2026-11-29T01:00:00.000Z",
        }),
      ).toThrow("CONFLICT_STATUS");
      expect(repo.findAssetById("ast_proof_fail")).toBeNull();
      expect(sheets.Assets.setValuesCalls).toHaveLength(assetSetsBefore);

      // 4. addAssetRecord: CONFLICT_STATUS dan QUOTA_EXCEEDED
      expect(() =>
        repo.addAssetRecord(
          {
            assetId: "ast_status_fail",
            orderCode: "TW-LOCK0001",
            kind: "photo",
            driveFileId: "drv_s",
            mime: "image/jpeg",
            sizeBytes: 100,
            createdAt: "2026-11-29T01:00:00.000Z",
          },
          {
            allowedOrderStatuses: ["draft", "awaiting_payment", "rejected"],
            maxPhotos: 2,
          },
        ),
      ).toThrow("CONFLICT_STATUS");

      repo.addAssetRecord(
        {
          assetId: "ast_q1",
          orderCode: "TW-LOCK0002",
          kind: "photo",
          driveFileId: "drv_q1",
          mime: "image/jpeg",
          sizeBytes: 100,
          createdAt: "2026-11-29T01:00:00.000Z",
        },
        {
          allowedOrderStatuses: ["draft", "awaiting_payment", "rejected"],
          maxPhotos: 1,
        },
      );
      expect(() =>
        repo.addAssetRecord(
          {
            assetId: "ast_q2",
            orderCode: "TW-LOCK0002",
            kind: "photo",
            driveFileId: "drv_q2",
            mime: "image/jpeg",
            sizeBytes: 100,
            createdAt: "2026-11-29T01:00:00.000Z",
          },
          {
            allowedOrderStatuses: ["draft", "awaiting_payment", "rejected"],
            maxPhotos: 1,
          },
        ),
      ).toThrow("QUOTA_EXCEEDED");
      expect(repo.findAssetById("ast_q2")).toBeNull();
    });
  });

  describe("Code.ts — Alur End-to-End Fase 2 via doPost", () => {
    it("menjalankan createOrder -> getOrder -> checkSlugAvailability -> saveOrder -> uploadPhoto -> getPreview -> deletePhoto -> submitOrder -> uploadPaymentProof -> track", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"], ["draft_days", "7"]);
      sheets.Templates.rows.push([
        "birthday-story",
        "Birthday Story",
        "Kejutan ulang tahun",
        1,
        true,
        1,
      ]);
      sheets.Music.rows.push([
        "trk_pagi",
        "Pagi Hangat",
        "Studio",
        "CC0",
        "https://example.com",
        "/music/pagi.mp3",
        "warm",
        90,
        true,
      ]);

      const env = setupGasGlobals({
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

      // 1. createOrder
      const created = post({
        action: "createOrder",
        templateId: "birthday-story",
        honeypot: "",
      });
      expect(created.ok).toBe(true);
      const { orderCode, manageToken } = created.data;
      expect(orderCode).toMatch(/^TW-/);
      expect(typeof manageToken).toBe("string");

      // 2. getOrder
      const fetched = post({ action: "getOrder", orderCode, token: manageToken });
      expect(fetched.ok).toBe(true);
      expect(fetched.data.status).toBe("draft");
      expect(fetched.data.manageTokenHash).toBeUndefined();

      // 3. checkSlugAvailability (demo bentrok, baru tersedia)
      const slugDemo = post({ action: "checkSlugAvailability", slug: "demo-sari-bimo" });
      expect(slugDemo).toEqual({
        ok: true,
        data: { available: false, slug: "demo-sari-bimo" },
      });
      const slugNew = post({
        action: "checkSlugAvailability",
        slug: "dina-ultah-k7p2",
        excludeOrderCode: orderCode,
        token: manageToken,
      });
      expect(slugNew).toEqual({
        ok: true,
        data: { available: true, slug: "dina-ultah-k7p2" },
      });

      // 4. uploadPhoto (2 foto, 1 akan dihapus)
      const up1 = post({
        action: "uploadPhoto",
        orderCode,
        token: manageToken,
        filename: "kenangan-1.jpg",
        mime: "image/jpeg",
        dataBase64: VALID_JPEG_BASE64,
      });
      expect(up1.ok).toBe(true);
      const assetId1 = up1.data.asset.assetId;

      const up2 = post({
        action: "uploadPhoto",
        orderCode,
        token: manageToken,
        filename: "kenangan-2.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      });
      expect(up2.ok).toBe(true);
      const assetId2 = up2.data.asset.assetId;

      // 5. saveOrder
      const completeContent = {
        meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
        recipient: { name: "Dina Kartika", nickname: "Dina" },
        sender: { name: "Raka Mahendra" },
        music: { mode: "library", trackId: "trk_pagi" },
        photos: [
          { assetId: assetId1, caption: "Di kedai kopi" },
          { assetId: assetId2, caption: "Akan dihapus" },
        ],
        scenes: {
          intro: { lines: ["Hai Dina,", "Selamat ulang tahun!"] },
          quiz: {
            enabled: true,
            questions: [
              {
                q: "Kopi favorit?",
                options: ["Susu gula aren", "Americano"],
                correctIndex: 0,
              },
            ],
          },
          letter: {
            enabled: true,
            paragraphs: ["Semoga selalu bahagia dan sehat selalu."],
            signature: "Dari Raka",
          },
          finale: {
            headline: "Selamat Ulang Tahun, Dina!",
            polaroidPhotoIndex: 0,
            polaroidCaption: "Kenangan hangat",
          },
        },
      };

      const saved = post({
        action: "saveOrder",
        orderCode,
        token: manageToken,
        buyerName: "Raka Mahendra",
        buyerWhatsapp: "0812-3456-7890",
        customSlug: "dina-ultah-k7p2",
        theme: { presetId: "sunset", motion: "playful" },
        content: completeContent,
      });
      expect(saved.ok).toBe(true);
      expect(saved.data.buyerWhatsapp).toBe("6281234567890");
      expect(saved.data.customSlug).toBe("dina-ultah-k7p2");

      // 6. getPreview
      const preview = post({ action: "getPreview", orderCode, token: manageToken });
      expect(preview.ok).toBe(true);
      expect(preview.data.photoUrls[assetId1]).toContain("https://drive.google.com/thumbnail?id=");
      expect(preview.data.musicTrack?.trackId).toBe("trk_pagi");

      // 7. deletePhoto (hapus foto ke-2 dan bersihkan dari content_json)
      const del = post({
        action: "deletePhoto",
        orderCode,
        token: manageToken,
        assetId: assetId2,
      });
      expect(del).toEqual({ ok: true, data: { deleted: true, assetId: assetId2 } });
      expect(
        Array.from(env.fileById.values()).filter((f) => f.removed).length,
      ).toBe(1);

      // 8. submitOrder
      const submitted = post({
        action: "submitOrder",
        orderCode,
        token: manageToken,
        acceptedTerms: true,
      });
      expect(submitted.ok).toBe(true);
      expect(submitted.data.status).toBe("awaiting_payment");

      // 9. uploadPaymentProof
      const paid = post({
        action: "uploadPaymentProof",
        orderCode,
        token: manageToken,
        filename: "transfer.png",
        mime: "image/png",
        dataBase64: VALID_PNG_BASE64,
      });
      expect(paid.ok).toBe(true);
      expect(paid.data.status).toBe("in_review");
      expect(paid.data.driveFileId).toBeUndefined();

      // Pastikan file bukti bayar berstatus PRIVATE / NONE
      const proofsFolder = env.rootFolderState.folders.get("payment-proofs");
      expect(proofsFolder?.files).toHaveLength(1);
      expect(proofsFolder?.files[0].sharingHistory).toEqual([
        { access: DRIVE_ACCESS.PRIVATE, permission: DRIVE_PERMISSION.NONE },
      ]);

      // 10. track (hanya status & cap waktu, tanpa bocor konten)
      const tracked = post({ action: "track", orderCode });
      expect(tracked.ok).toBe(true);
      expect(tracked.data.status).toBe("in_review");
      expect(tracked.data.content).toBeUndefined();
      expect(tracked.data.buyerName).toBeUndefined();
      expect(tracked.data.buyerWhatsapp).toBeUndefined();
      expect(tracked.data.photoUrls).toBeUndefined();
    });

    it("doPost mengembalikan SERVER_BUSY saat LockService.tryLock gagal pada aksi tulis Fase 2", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
        lockAcquired: false,
      });

      const { doPost } = await import("../src/Code");
      const res = JSON.parse(
        doPost({
          postData: {
            contents: JSON.stringify({
              action: "createOrder",
              templateId: "birthday-story",
            }),
          },
        } as GoogleAppsScript.Events.DoPost).getContent(),
      );
      expect(res.ok).toBe(false);
      expect(res.error.code).toBe("SERVER_BUSY");
    });

    it("doPost menegakkan Turnstile saat TURNSTILE_SECRET aktif", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      setupGasGlobals({
        sheets,
        scriptProperties: {
          HMAC_SECRET: VALID_SECRET,
          TURNSTILE_SECRET: "secret-turnstile-prod",
        },
        urlFetchHandler: (_url, params) => {
          const payload = params?.payload as { response?: string } | undefined;
          const valid = payload?.response === "token-lolos";
          return {
            getResponseCode: () => 200,
            getContentText: () => JSON.stringify({ success: valid }),
          };
        },
      });

      const { doPost } = await import("../src/Code");
      const post = (payload: Record<string, unknown>) =>
        JSON.parse(
          doPost({
            postData: { contents: JSON.stringify(payload) },
          } as GoogleAppsScript.Events.DoPost).getContent(),
        );

      const deniedEmpty = post({
        action: "createOrder",
        templateId: "birthday-story",
        turnstileToken: "",
      });
      expect(deniedEmpty.ok).toBe(false);
      expect(deniedEmpty.error.code).toBe("FORBIDDEN");

      const deniedInvalid = post({
        action: "createOrder",
        templateId: "birthday-story",
        turnstileToken: "token-palsu",
      });
      expect(deniedInvalid.ok).toBe(false);
      expect(deniedInvalid.error.code).toBe("FORBIDDEN");

      const allowed = post({
        action: "createOrder",
        templateId: "birthday-story",
        turnstileToken: "token-lolos",
      });
      expect(allowed.ok).toBe(true);
      expect(allowed.data.orderCode).toMatch(/^TW-/);
    });
  });

  describe("sheets.ts & Code.ts — cleanupLiveTestOrders (editor-only)", () => {
    it("menolak kode demo (TW-DEMO0001, TW-DEMO0002) dan kode tidak valid ke skipped tanpa menyentuh baris demo atau Drive", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      const driveRemoveCalls: string[] = [];

      setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
        driveRemoveHandler: (fileId) => {
          driveRemoveCalls.push(fileId);
        },
      });

      const { seedDemoBirthdayStoryGifts, cleanupLiveTestOrders } = await import(
        "../src/sheets"
      );
      seedDemoBirthdayStoryGifts();

      const ordersBefore = sheets.Orders.rows.map((r) => [...r]);
      const giftsBefore = sheets.Gifts.rows.map((r) => [...r]);

      const report = cleanupLiveTestOrders([
        "TW-DEMO0001",
        "tw-demo0002",
        "INVALID",
        "TW-00000001",
        "",
      ]);

      expect(report.ok).toBe(true);
      expect(report.cleaned).toEqual([]);
      expect(report.skipped).toEqual([
        "TW-DEMO0001",
        "TW-DEMO0002",
        "INVALID",
        "TW-00000001",
        "",
      ]);
      expect(report.deletedDriveIds).toEqual([]);
      expect(report.deletedRows).toEqual({ assets: 0, gifts: 0, orders: 0 });
      expect(sheets.Orders.rows).toEqual(ordersBefore);
      expect(sheets.Gifts.rows).toEqual(giftsBefore);
      expect(sheets.Orders.deleteRowCalls).toEqual([]);
      expect(sheets.Gifts.deleteRowCalls).toEqual([]);
      expect(sheets.Assets.deleteRowCalls).toEqual([]);
      expect(driveRemoveCalls).toEqual([]);
    });

    it("menghapus permanen aset Drive (foto, bukti bayar, folder order) lalu menghapus baris Assets, Gifts, dan Orders dari bawah ke atas dalam LockService", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      const removedIds: string[] = [];

      const { lockObj } = setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
        driveRemoveHandler: (fileId) => {
          if (fileId === "file-already-gone") {
            throw new Error(`File not found: ${fileId}`);
          }
          removedIds.push(fileId);
        },
      });

      const { seedDemoBirthdayStoryGifts } = await import("../src/sheets");
      seedDemoBirthdayStoryGifts();
      lockObj.tryLock.mockClear();
      lockObj.releaseLock.mockClear();

      const makeOrderRow = (
        orderCode: string,
        proofFileId: string,
        folderId: string,
        publicId: string,
      ) => [
        orderCode,
        "birthday-story",
        "in_review",
        "hash",
        "Pemesan Uji",
        "6281234567890",
        35000,
        proofFileId,
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "2026-12-01T00:00:00.000Z",
        "",
        "2026-12-01T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        publicId,
        folderId,
        "",
      ];

      const makeGiftRow = (publicId: string, orderCode: string, slug: string) => [
        publicId,
        orderCode,
        slug,
        "{}",
        "{}",
        "",
        "",
        "",
        "",
        "",
        false,
        0,
        "",
        "",
      ];

      // Interleaved rows: demo + 2 test orders + 1 unrelated valid order
      sheets.Orders.rows.push(
        makeOrderRow("TW-ABCD2345", "proof-file-1", "folder-order-1", "abcd23456789"),
        makeOrderRow("TW-KEEP9999", "proof-file-keep", "folder-order-keep", "keep99999999"),
        makeOrderRow("TW-EFGH6789", "file-already-gone", "folder-order-2", "efgh67892345"),
      );

      sheets.Gifts.rows.push(
        makeGiftRow("abcd23456789", "TW-ABCD2345", "uji-satu"),
        makeGiftRow("keep99999999", "TW-KEEP9999", "order-disimpan"),
        makeGiftRow("efgh67892345", "TW-EFGH6789", "uji-dua"),
      );

      sheets.Assets.rows.push(
        ["ast_1", "TW-ABCD2345", "photo", "photo-file-1", "image/jpeg", 1024, "2026-12-01T00:00:00.000Z"],
        ["ast_keep", "TW-KEEP9999", "photo", "photo-file-keep", "image/jpeg", 1024, "2026-12-01T00:00:00.000Z"],
        ["ast_2", "TW-ABCD2345", "photo", "photo-file-2", "image/png", 2048, "2026-12-01T00:00:00.000Z"],
        ["ast_3", "TW-ABCD2345", "payment_proof", "proof-file-1", "image/png", 512, "2026-12-01T00:00:00.000Z"],
        ["ast_4", "TW-EFGH6789", "photo", "photo-file-3", "image/jpeg", 1500, "2026-12-01T00:00:00.000Z"],
      );

      const { cleanupLiveTestOrders, doPost } = await import("../src/Code");

      // Pastikan TIDAK diekspos di doPost
      const postRes = JSON.parse(
        doPost({
          postData: {
            contents: JSON.stringify({
              action: "cleanupLiveTestOrders",
              orderCodes: ["TW-ABCD2345"],
            }),
          },
        } as GoogleAppsScript.Events.DoPost).getContent(),
      );
      expect(postRes.ok).toBe(false);
      expect(postRes.error.code).toBe("INVALID_INPUT");

      const report = cleanupLiveTestOrders([
        "TW-DEMO0001",
        "tw-abcd2345",
        "TW-EFGH6789",
        "TW-ZZZZ2222",
        "bad-code",
      ]);

      expect(lockObj.tryLock).toHaveBeenCalledWith(15_000);
      expect(lockObj.releaseLock).toHaveBeenCalledTimes(1);

      expect(report.ok).toBe(true);
      expect(report.cleaned).toEqual(["TW-ABCD2345", "TW-EFGH6789"]);
      expect(report.skipped).toEqual(["TW-DEMO0001", "bad-code"]);
      expect(report.notFound).toEqual(["TW-ZZZZ2222"]);
      expect(report.deletedRows).toEqual({
        assets: 4,
        gifts: 2,
        orders: 2,
      });

      // File Assets + payment_proof dihapus sebelum folder, dan proof-file-1 tidak duplikat
      expect(removedIds).toEqual([
        "photo-file-1",
        "photo-file-2",
        "proof-file-1",
        "photo-file-3",
        "folder-order-1",
        "folder-order-2",
      ]);
      expect(removedIds).not.toContain("photo-file-keep");
      expect(removedIds).not.toContain("proof-file-keep");
      expect(removedIds).not.toContain("folder-order-keep");

      // deleteRow dipanggil dari bawah ke atas (descending)
      expect(sheets.Assets.deleteRowCalls).toEqual([6, 5, 4, 2]);
      expect(sheets.Gifts.deleteRowCalls).toEqual([6, 4]);
      expect(sheets.Orders.deleteRowCalls).toEqual([6, 4]);

      // Baris demo & TW-KEEP9999 tetap utuh
      expect(sheets.Orders.rows.map((r) => r[0])).toEqual([
        "order_code",
        "TW-DEMO0001",
        "TW-DEMO0002",
        "TW-KEEP9999",
      ]);
      expect(sheets.Gifts.rows.map((r) => r[1])).toEqual([
        "order_code",
        "TW-DEMO0001",
        "TW-DEMO0002",
        "TW-KEEP9999",
      ]);
      expect(sheets.Assets.rows.map((r) => r[0])).toEqual([
        "asset_id",
        "ast_keep",
      ]);
    });

    it("cleanupLiveTestOrders melempar SERVER_BUSY saat LockService.tryLock gagal", async () => {
      const sheets = createEmptyDbSheets();
      setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
        lockAcquired: false,
      });

      const { cleanupLiveTestOrders } = await import("../src/sheets");
      expect(() => cleanupLiveTestOrders(["TW-ABCD2345"])).toThrow(/SERVER_BUSY/);
    });
  });

  describe("Task 2 Fase 3 — RichTextValue bukti bayar, admin_preview_link, & ?a= di Code.ts", () => {
    it("recordPaymentProofAndSubmitReview dan updateOrderAndGift memasang RichTextValue hyperlink pada kolom 8 (payment_proof_file_id) di dalam withScriptLock setelah setValues tanpa mengubah nilai mentah getValues()", async () => {
      const sheets = createEmptyDbSheets();
      const env = setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
      });

      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository();

      repo.createOrderWithGift({
        order: {
          orderCode: "TW-PAYR1234",
          templateId: "birthday-story",
          status: "awaiting_payment",
          publicId: "",
          manageTokenHash: "hash-buyer",
          buyerName: "Dina",
          buyerWhatsapp: "6281234567890",
          priceIdr: 35000,
          paymentProofFileId: "",
          paidAt: "",
          reviewedAt: "",
          rejectReason: "",
          acceptedTermsAt: "2026-12-01T00:00:00.000Z",
          draftExpiresAt: "2026-12-08T00:00:00.000Z",
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
          driveFolderId: "",
          adminPreviewLink: "",
        },
        gift: {
          publicId: "",
          orderCode: "TW-PAYR1234",
          customSlug: "",
          contentJson: "{}",
          themeJson: JSON.stringify({ presetId: "rose", motion: "calm" }),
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
      });

      env.callLog.length = 0;
      sheets.Orders.setRichTextCalls.length = 0;

      repo.recordPaymentProofAndSubmitReview({
        orderCode: "TW-PAYR1234",
        asset: {
          assetId: "ast_proof_1",
          orderCode: "TW-PAYR1234",
          kind: "payment_proof",
          driveFileId: "drv_proof_abc123",
          mime: "image/png",
          sizeBytes: 2048,
          createdAt: "2026-12-01T01:00:00.000Z",
        },
        paymentProofFileId: "drv_proof_abc123",
        paidAt: "2026-12-01T01:00:00.000Z",
        updatedAt: "2026-12-01T01:00:00.000Z",
      });

      expect(env.callLog).toEqual([
        "tryLock",
        "setValues:Assets",
        "setValues:Orders",
        "setRichTextValue:Orders:r2c8",
        "releaseLock",
      ]);
      expect(sheets.Orders.setRichTextCalls).toHaveLength(1);
      expect(sheets.Orders.setRichTextCalls[0].row).toBe(2);
      expect(sheets.Orders.setRichTextCalls[0].col).toBe(8);
      expect(sheets.Orders.setRichTextCalls[0].value.getText()).toBe("drv_proof_abc123");
      expect(sheets.Orders.setRichTextCalls[0].value.getLinkUrl()).toBe(
        "https://drive.google.com/file/d/drv_proof_abc123/view",
      );

      // getValues() tetap membaca string mentah ID Drive
      expect(sheets.Orders.rows[1][7]).toBe("drv_proof_abc123");
      expect(repo.findOrderByCode("TW-PAYR1234")?.paymentProofFileId).toBe(
        "drv_proof_abc123",
      );

      // updateOrderAndGift juga memasang RichTextValue di dalam withScriptLock setelah setValues
      env.callLog.length = 0;
      sheets.Orders.setRichTextCalls.length = 0;
      repo.updateOrderAndGift({
        orderCode: "TW-PAYR1234",
        orderPatch: {
          paymentProofFileId: "drv_proof_xyz789",
          updatedAt: "2026-12-01T02:00:00.000Z",
        },
      });
      expect(env.callLog).toEqual([
        "tryLock",
        "setValues:Orders",
        "setRichTextValue:Orders:r2c8",
        "releaseLock",
      ]);
      expect(sheets.Orders.setRichTextCalls[0].value.getText()).toBe("drv_proof_xyz789");
      expect(sheets.Orders.setRichTextCalls[0].value.getLinkUrl()).toBe(
        "https://drive.google.com/file/d/drv_proof_xyz789/view",
      );
      expect(repo.findOrderByCode("TW-PAYR1234")?.paymentProofFileId).toBe(
        "drv_proof_xyz789",
      );
    });

    it("doPost menyambungkan ADMIN_SECRET + SITE_URL untuk admin_preview_link, mode edit ?a= + Audit, dan fail-closed INTERNAL bila ADMIN_SECRET tidak tersedia", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["price_idr", "35000"]);
      sheets.Music.rows.push([
        "trk_pagi",
        "Pagi Hangat",
        "Studio",
        "CC0",
        "https://example.test/cc0",
        "/music/pagi.mp3",
        "hangat",
        120,
        true,
      ]);

      const env = setupGasGlobals({
        sheets,
        scriptProperties: {
          HMAC_SECRET: VALID_SECRET,
          ADMIN_SECRET: VALID_ADMIN_SECRET,
          SITE_URL: "https://hadiah.example.com/",
        },
      });

      const { doPost } = await import("../src/Code");
      const { createAdminSignature } = await import("../src/core/tokens");
      const post = (payload: Record<string, unknown>) =>
        JSON.parse(
          doPost({
            postData: { contents: JSON.stringify(payload) },
          } as GoogleAppsScript.Events.DoPost).getContent(),
        );

      const created = post({
        action: "createOrder",
        templateId: "birthday-story",
      });
      expect(created.ok).toBe(true);
      const orderCode = created.data.orderCode as string;
      const expectedSig = createAdminSignature(VALID_ADMIN_SECRET, orderCode);

      // Kolom 18 (index 17) di Orders terisi admin_preview_link lengkap
      expect(sheets.Orders.rows[1][17]).toBe(
        `https://hadiah.example.com/preview/${orderCode}?a=${expectedSig}`,
      );
      expect(JSON.stringify(created.data)).not.toContain(expectedSig);

      // Pindahkan ke in_review untuk menguji akses admin
      sheets.Orders.rows[1][2] = "in_review";

      const previewRes = post({
        action: "getPreview",
        orderCode,
        adminSig: expectedSig,
      });
      expect(previewRes.ok).toBe(true);
      expect(previewRes.data.accessMode).toBe("admin");

      const getOrderRes = post({
        action: "getOrder",
        orderCode,
        adminSig: expectedSig,
      });
      expect(getOrderRes.ok).toBe(true);
      expect(getOrderRes.data.accessMode).toBe("admin");
      expect(getOrderRes.data.canEdit).toBe(true);

      const saveRes = post({
        action: "saveOrder",
        orderCode,
        adminSig: expectedSig,
        content: {
          meta: { templateId: "birthday-story", schemaVersion: 1, lang: "id" },
          recipient: { name: "Dina", nickname: "Dina" },
          sender: { name: "Raka" },
          music: { mode: "none" },
          photos: [],
          scenes: {
            intro: { lines: ["Hai Dina"] },
            quiz: { enabled: false, questions: [] },
            letter: { enabled: false, paragraphs: [], signature: "" },
            finale: { headline: "Selamat", polaroidPhotoIndex: 0, polaroidCaption: "" },
          },
        },
      });
      expect(saveRes.ok).toBe(true);
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][1]).toBe("admin-link");
      expect(sheets.Audit.rows[1][2]).toBe("ADMIN_EDIT_ORDER");
      expect(sheets.Audit.rows[1][3]).toBe(orderCode);

      const submitDenied = post({
        action: "submitOrder",
        orderCode,
        adminSig: expectedSig,
        acceptedTerms: true,
      });
      expect(submitDenied.ok).toBe(false);
      expect(submitDenied.error.code).toBe("FORBIDDEN");

      // Hapus ADMIN_SECRET -> permintaan adminSig harus fail-closed INTERNAL
      delete env.props.ADMIN_SECRET;
      const failClosed = post({
        action: "getOrder",
        orderCode,
        adminSig: expectedSig,
      });
      expect(failClosed.ok).toBe(false);
      expect(failClosed.error.code).toBe("INTERNAL");
    });
  });

  describe("Task 4 Fase 3 — Ekstensi sheets.ts & Menu Google Sheet admin.ts", () => {
    it("createSheetsRepository memenuhi AdminRepository: findAllAssetsByOrderCode, deleteAssetsByOrderCode, appendAuditEntry (formula-safe), listAll*, dan Reports", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Orders.rows.push(
        ["", "birthday-story", "draft", "", "", "", 0, "", "", "", "", "", "", "", "", "", "", ""],
        [
          "TW-ORD00001",
          "birthday-story",
          "active",
          "hash1",
          "Budi",
          "628111111111",
          35000,
          "drv_proof_1",
          "2026-12-01T00:00:00.000Z",
          "2026-12-01T01:00:00.000Z",
          "",
          "2026-12-01T00:00:00.000Z",
          "",
          "2026-12-01T00:00:00.000Z",
          "2026-12-01T01:00:00.000Z",
          "pidord000001",
          "drv_fld_1",
          "https://hadiah.example.com/preview/TW-ORD00001?a=sig1",
        ],
      );
      sheets.Gifts.rows.push(
        ["", "", "", "{}", "{}", "", "", "", "", "", false, 0, "", ""],
        [
          "pidord000001",
          "TW-ORD00001",
          "kado-budi",
          "{}",
          '{"presetId":"rose","motion":"calm"}',
          "",
          "",
          "",
          "2026-12-01T01:00:00.000Z",
          "2027-12-01T01:00:00.000Z",
          false,
          3,
          "2026-12-01T02:00:00.000Z",
          "2026-12-01T03:00:00.000Z",
        ],
      );
      sheets.Assets.rows.push(
        ["", "TW-ORD00001", "photo", "drv_skip", "image/jpeg", 100, ""],
        ["ast_1", "TW-ORD00001", "photo", "drv_p1", "image/jpeg", 1024, "2026-12-01T00:00:00.000Z"],
        ["ast_keep", "TW-KEEP9999", "photo", "drv_keep", "image/jpeg", 2048, "2026-12-01T00:00:00.000Z"],
        ["ast_2", "TW-ORD00001", "payment_proof", "drv_proof_1", "image/png", 512, "2026-12-01T00:05:00.000Z"],
      );

      const env = setupGasGlobals({ sheets });
      const { createSheetsRepository } = await import("../src/sheets");
      const repo = createSheetsRepository() as unknown as import("../src/core/admin-actions").AdminRepository;

      // listAllOrders / listAllGifts / listAllAssets membaca 1 batch getValues()
      const allOrders = repo.listAllOrders();
      expect(allOrders).toHaveLength(1);
      expect(allOrders[0].orderCode).toBe("TW-ORD00001");
      expect(sheets.Orders.getValuesCalls).toBe(1);

      const allGifts = repo.listAllGifts();
      expect(allGifts).toHaveLength(1);
      expect(allGifts[0].orderCode).toBe("TW-ORD00001");
      expect(sheets.Gifts.getValuesCalls).toBe(1);

      const allAssets = repo.listAllAssets();
      expect(allAssets).toHaveLength(3);
      expect(sheets.Assets.getValuesCalls).toBe(1);

      // findAllAssetsByOrderCode mengembalikan foto + bukti bayar
      const orderAssets = repo.findAllAssetsByOrderCode("  tw-ord00001 ");
      expect(orderAssets.map((a) => a.assetId)).toEqual(["ast_1", "ast_2"]);

      // deleteAssetsByOrderCode mengunci ScriptLock dan menghapus bottom-up
      env.callLog.length = 0;
      const deletedCount = repo.deleteAssetsByOrderCode("tw-ord00001");
      expect(deletedCount).toBe(2);
      expect(env.callLog).toEqual(["tryLock", "releaseLock"]);
      expect(sheets.Assets.deleteRowCalls).toEqual([5, 3]);
      expect(sheets.Assets.rows.map((r) => r[0])).toEqual(["asset_id", "", "ast_keep"]);

      // appendAuditEntry mengunci ScriptLock + menyaring formula injection
      env.callLog.length = 0;
      repo.appendAuditEntry({
        timestamp: "2026-12-01T04:00:00.000Z",
        adminEmail: "=HYPERLINK(\"http://evil\",\"admin\")",
        action: "+SUSPEND",
        orderCode: "TW-ORD00001",
        detail: "@SUM(1,2)",
      });
      expect(env.callLog).toEqual(["tryLock", "setValues:Audit", "releaseLock"]);
      expect(sheets.Audit.rows[1]).toEqual([
        "2026-12-01T04:00:00.000Z",
        "'=HYPERLINK(\"http://evil\",\"admin\")",
        "'+SUSPEND",
        "TW-ORD00001",
        "'@SUM(1,2)",
      ]);

      // addReportRecord (LockService + sanitasi formula), findReportById, updateReportStatus (LockService)
      env.callLog.length = 0;
      repo.addReportRecord({
        reportId: "rep_001",
        publicId: "pidord000001",
        reason: "=CMD|'/C calc'!A0",
        note: "-catatan berbahaya",
        status: "open",
        createdAt: "2026-12-01T05:00:00.000Z",
      });
      expect(env.callLog).toEqual(["tryLock", "setValues:Reports", "releaseLock"]);
      expect(sheets.Reports.rows[1]).toEqual([
        "rep_001",
        "pidord000001",
        "'=CMD|'/C calc'!A0",
        "'-catatan berbahaya",
        "open",
        "2026-12-01T05:00:00.000Z",
      ]);

      expect(repo.findReportById("rep_001")).toMatchObject({
        reportId: "rep_001",
        publicId: "pidord000001",
        status: "open",
      });
      expect(repo.findReportById("rep_missing")).toBeNull();

      env.callLog.length = 0;
      expect(repo.updateReportStatus("rep_001", "resolved")).toBe(true);
      expect(env.callLog).toEqual(["tryLock", "setValues:Reports", "releaseLock"]);
      expect(repo.findReportById("rep_001")?.status).toBe("resolved");
      expect(repo.updateReportStatus("rep_missing", "resolved")).toBe(false);
    });

    it("onOpen() membangun menu Temu Waktu murni UI tanpa memanggil PropertiesService, DriveApp, Session, LockService, atau ScriptApp", async () => {
      const sheets = createEmptyDbSheets();
      const env = setupGasGlobals({ sheets });

      // Hapus API berat/izin untuk membuktikan onOpen() murni UI
      const globalAny = globalThis as Record<string, unknown>;
      delete globalAny.PropertiesService;
      delete globalAny.DriveApp;
      delete globalAny.Session;
      delete globalAny.LockService;
      delete globalAny.ScriptApp;

      const { onOpen } = await import("../src/Code");
      expect(() => onOpen()).not.toThrow();
      expect(env.createdMenus).toHaveLength(1);
      expect(env.createdMenus[0].caption).toBe("Temu Waktu");
      expect(env.createdMenus[0].addedToUi).toBe(true);
      expect(env.createdMenus[0].items).toEqual([
        { caption: "Setujui order terpilih", functionName: "adminApproveSelectedOrder" },
        { caption: "Tolak order terpilih", functionName: "adminRejectSelectedOrder" },
        { caption: "Perpanjang order terpilih", functionName: "adminExtendSelectedOrder" },
        { caption: "Tangguhkan / Aktifkan kembali", functionName: "adminToggleSuspendSelectedOrder" },
        { caption: "Hapus permanen order terpilih", functionName: "adminPermanentlyDeleteSelectedOrder" },
        { caption: "Buat kode pengujian", functionName: "adminCreateTestOrder" },
        { caption: "Pasang/Periksa Trigger Cron Harian", functionName: "adminInstallOrCheckDailyCronTrigger" },
        { caption: "Rekonsiliasi File Drive Yatim", functionName: "adminRunDriveReconciliationCheck" },
      ]);
    });

    it("adminApproveSelectedOrder menyetujui baris in_review, mengisi public_id & expires_at, dan fallback admin-unknown saat email kosong", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["active_days", "365"]);
      sheets.Orders.rows.push([
        "TW-APPR2345",
        "birthday-story",
        "in_review",
        "hash-buyer",
        "Sari",
        "6281234567890",
        35000,
        "drv_proof_1",
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "2026-12-01T00:00:00.000Z",
        "2026-12-08T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "",
      ]);
      sheets.Gifts.rows.push([
        "",
        "TW-APPR2345",
        "",
        "{}",
        "{}",
        "",
        "",
        "",
        "",
        "",
        false,
        0,
        "",
        "",
      ]);
      // Order kedua untuk uji fallback email kosong
      sheets.Orders.rows.push([
        "TW-APPR5678",
        "birthday-story",
        "in_review",
        "hash-buyer-2",
        "Raka",
        "6281234567891",
        35000,
        "drv_proof_2",
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "2026-12-01T00:00:00.000Z",
        "2026-12-08T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "",
      ]);
      sheets.Gifts.rows.push([
        "",
        "TW-APPR5678",
        "",
        "{}",
        "{}",
        "",
        "",
        "",
        "",
        "",
        false,
        0,
        "",
        "",
      ]);

      const env = setupGasGlobals({
        sheets,
        scriptProperties: {
          HMAC_SECRET: VALID_SECRET,
          ADMIN_SECRET: VALID_ADMIN_SECRET,
          SITE_URL: "https://hadiah.example.com",
        },
        activeSelection: { sheetName: "Orders", row: 2 },
        activeUserEmail: "owner@temuwaktu.id",
      });

      const { adminApproveSelectedOrder } = await import("../src/Code");
      adminApproveSelectedOrder();

      expect(sheets.Orders.rows[1][2]).toBe("active");
      const publicId = String(sheets.Orders.rows[1][15]);
      expect(publicId).toHaveLength(12);
      expect(sheets.Gifts.rows[1][0]).toBe(publicId);
      expect(String(sheets.Gifts.rows[1][9])).not.toBe("");
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][1]).toBe("owner@temuwaktu.id");
      expect(sheets.Audit.rows[1][2]).toBe("APPROVE_ORDER");
      expect(sheets.Audit.rows[1][3]).toBe("TW-APPR2345");
      expect(env.alertCalls[env.alertCalls.length - 1]?.join(" ")).toContain("TW-APPR2345");

      // Uji fallback admin-unknown saat Session.getActiveUser().getEmail() kosong
      vi.resetModules();
      setupGasGlobals({
        sheets,
        scriptProperties: { HMAC_SECRET: VALID_SECRET },
        activeSelection: { sheetName: "Orders", row: 3 },
        activeUserEmail: "   ",
      });
      const codeMod2 = await import("../src/Code");
      codeMod2.adminApproveSelectedOrder();
      expect(sheets.Orders.rows[2][2]).toBe("active");
      expect(sheets.Audit.rows).toHaveLength(3);
      expect(sheets.Audit.rows[2][1]).toBe("admin-unknown");
    });

    it("adminRejectSelectedOrder membatalkan saat CANCEL/kosong dan menolak + menulis Audit saat alasan diisi", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Orders.rows.push([
        "TW-REJC2345",
        "birthday-story",
        "in_review",
        "hash",
        "Dina",
        "6281234567890",
        35000,
        "drv_proof_1",
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "2026-12-01T00:00:00.000Z",
        "2026-12-08T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "",
      ]);

      const env = setupGasGlobals({
        sheets,
        activeSelection: { sheetName: "Orders", row: 2 },
        activeUserEmail: "reviewer@temuwaktu.id",
        promptQueue: [
          { button: "CANCEL", text: "tidak jadi" },
          { button: "OK", text: "   " },
          { button: "OK", text: "Nominal transfer kurang" },
        ],
      });

      const { adminRejectSelectedOrder } = await import("../src/Code");

      // 1. Prompt CANCEL -> tidak mengubah status atau menulis Audit
      adminRejectSelectedOrder();
      expect(sheets.Orders.rows[1][2]).toBe("in_review");
      expect(sheets.Audit.rows).toHaveLength(1);

      // 2. Prompt OK tapi kosong -> batal menolak
      adminRejectSelectedOrder();
      expect(sheets.Orders.rows[1][2]).toBe("in_review");
      expect(sheets.Audit.rows).toHaveLength(1);
      expect(env.alertCalls[env.alertCalls.length - 1]?.join(" ")).toContain("wajib");

      // 3. Prompt OK + alasan valid -> status rejected + Audit
      adminRejectSelectedOrder();
      expect(sheets.Orders.rows[1][2]).toBe("rejected");
      expect(sheets.Orders.rows[1][10]).toBe("Nominal transfer kurang");
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][1]).toBe("reviewer@temuwaktu.id");
      expect(sheets.Audit.rows[1][2]).toBe("REJECT_ORDER");
      expect(sheets.Audit.rows[1][4]).toContain("Nominal transfer kurang");
    });

    it("adminExtendSelectedOrder memperpanjang order active dan expired dalam masa tenggang lewat prompt hari", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["grace_days", "30"]);
      const futureIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
      const recentExpiredIso = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

      sheets.Orders.rows.push(
        [
          "TW-EXTA2345",
          "birthday-story",
          "active",
          "hash1",
          "Budi",
          "6281111",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "pidexta12345",
          "",
          "",
        ],
        [
          "TW-EXTE2345",
          "birthday-story",
          "expired",
          "hash2",
          "Ani",
          "6282222",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "pidexte12345",
          "",
          "",
        ],
      );
      sheets.Gifts.rows.push(
        [
          "pidexta12345",
          "TW-EXTA2345",
          "",
          "{}",
          "{}",
          "",
          "",
          "",
          "2025-12-01T00:00:00.000Z",
          futureIso,
          false,
          0,
          "",
          "",
        ],
        [
          "pidexte12345",
          "TW-EXTE2345",
          "",
          "{}",
          "{}",
          "",
          "",
          "",
          "2025-11-01T00:00:00.000Z",
          recentExpiredIso,
          false,
          0,
          "",
          "",
        ],
      );

      const env = setupGasGlobals({
        sheets,
        activeSelection: { sheetName: "Orders", row: 2 },
        promptQueue: [
          { button: "OK", text: "abc" },
          { button: "OK", text: "30" },
          { button: "OK", text: "14" },
        ],
      });

      const { adminExtendSelectedOrder } = await import("../src/Code");

      // Input non-angka ditolak
      adminExtendSelectedOrder();
      expect(sheets.Gifts.rows[1][9]).toBe(futureIso);
      expect(sheets.Audit.rows).toHaveLength(1);

      // Active diperpanjang 30 hari
      adminExtendSelectedOrder();
      const extendedActiveMs = Date.parse(String(sheets.Gifts.rows[1][9]));
      expect(extendedActiveMs).toBeGreaterThan(Date.parse(futureIso) + 29 * 24 * 60 * 60 * 1000);
      expect(sheets.Orders.rows[1][2]).toBe("active");

      // Expired dalam masa tenggang diperpanjang 14 hari -> kembali active
      env.setActiveSelection({ sheetName: "Orders", row: 3 });
      adminExtendSelectedOrder();
      expect(sheets.Orders.rows[2][2]).toBe("active");
      expect(Date.parse(String(sheets.Gifts.rows[2][9]))).toBeGreaterThan(Date.now() + 13 * 24 * 60 * 60 * 1000);
      expect(sheets.Audit.rows).toHaveLength(3);
      expect(sheets.Audit.rows[1][2]).toBe("EXTEND_ORDER");
      expect(sheets.Audit.rows[2][2]).toBe("EXTEND_ORDER");
    });

    it("adminToggleSuspendSelectedOrder dari tab Reports menangguhkan gift terkait dan mengubah status report menjadi resolved", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Orders.rows.push([
        "TW-SUSP2345",
        "birthday-story",
        "active",
        "hash",
        "Sari",
        "628123",
        35000,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "pidsusp12345",
        "",
        "",
      ]);
      sheets.Gifts.rows.push([
        "pidsusp12345",
        "TW-SUSP2345",
        "sari-bimo",
        "{}",
        "{}",
        "",
        "",
        "",
        "2026-12-01T00:00:00.000Z",
        "2027-12-01T00:00:00.000Z",
        false,
        0,
        "",
        "",
      ]);
      sheets.Reports.rows.push([
        "rep_901",
        "pidsusp12345",
        "Konten mengganggu",
        "Dilaporkan penerima",
        "open",
        "2026-12-01T05:00:00.000Z",
      ]);

      setupGasGlobals({
        sheets,
        activeSelection: { sheetName: "Reports", row: 2 },
        activeUserEmail: "moderator@temuwaktu.id",
      });

      const { adminToggleSuspendSelectedOrder } = await import("../src/Code");
      adminToggleSuspendSelectedOrder();

      expect(sheets.Gifts.rows[1][10]).toBe(true);
      expect(sheets.Reports.rows[1][4]).toBe("resolved");
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][1]).toBe("moderator@temuwaktu.id");
      expect(sheets.Audit.rows[1][2]).toBe("SUSPEND_GIFT");
      expect(sheets.Audit.rows[1][4]).toContain("rep_901");
    });

    it("adminPermanentlyDeleteSelectedOrder mewajibkan konfirmasi ganda (YES_NO + ketik ulang orderCode persis) lalu menghapus Drive & mengosongkan PII tanpa setRichTextValue kosong", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Orders.rows.push([
        "TW-DEKM2345",
        "birthday-story",
        "expired",
        "secret-hash",
        "Nama Pribadi",
        "62899999999",
        35000,
        "drv_proof_del",
        "2026-10-01T00:00:00.000Z",
        "2026-10-01T01:00:00.000Z",
        "",
        "2026-10-01T00:00:00.000Z",
        "",
        "2026-10-01T00:00:00.000Z",
        "2026-10-01T01:00:00.000Z",
        "piddelp12345",
        "drv_folder_del",
        "https://hadiah.example.com/preview/TW-DEKM2345?a=sig",
      ]);
      sheets.Gifts.rows.push([
        "piddelp12345",
        "TW-DEKM2345",
        "slug-pribadi",
        '{"secret":"isi"}',
        "{}",
        "pwd-hash",
        "pwd-salt",
        "petunjuk",
        "2026-10-01T01:00:00.000Z",
        "2026-11-01T01:00:00.000Z",
        false,
        5,
        "",
        "",
      ]);
      sheets.Assets.rows.push(
        ["ast_p1", "TW-DEKM2345", "photo", "drv_photo_del", "image/jpeg", 1500, "2026-10-01T00:00:00.000Z"],
        ["ast_pr1", "TW-DEKM2345", "payment_proof", "drv_proof_del", "image/png", 900, "2026-10-01T00:00:00.000Z"],
      );

      const removedIds: string[] = [];
      const env = setupGasGlobals({
        sheets,
        activeSelection: { sheetName: "Orders", row: 2 },
        activeUserEmail: "admin@temuwaktu.id",
        driveRemoveHandler: (fileId) => {
          removedIds.push(fileId);
        },
      });

      const { adminPermanentlyDeleteSelectedOrder } = await import("../src/Code");

      // 1. Konfirmasi #1 = NO -> dibatalkan
      env.pushAlertButton("NO");
      adminPermanentlyDeleteSelectedOrder();
      expect(sheets.Orders.rows[1][2]).toBe("expired");
      expect(removedIds).toEqual([]);

      // 2. Konfirmasi #1 = YES, konfirmasi #2 tidak cocok -> dibatalkan
      env.pushAlertButton("YES");
      env.pushPromptResponse("OK", "TW-SALAH000");
      adminPermanentlyDeleteSelectedOrder();
      expect(sheets.Orders.rows[1][2]).toBe("expired");
      expect(removedIds).toEqual([]);
      expect(env.alertCalls[env.alertCalls.length - 1]?.join(" ")).toContain("tidak cocok");

      // 3. Kedua konfirmasi lolos -> Drive dihapus (file dulu, folder akhir), Assets dihapus, PII dikosongkan, Audit ditulis
      sheets.Orders.setRichTextCalls.length = 0;
      env.pushAlertButton("YES");
      env.pushPromptResponse("OK", "tw-dekm2345");
      adminPermanentlyDeleteSelectedOrder();
      expect(removedIds).toEqual(["drv_photo_del", "drv_proof_del", "drv_folder_del"]);
      expect(sheets.Assets.rows).toHaveLength(1);
      expect(sheets.Orders.rows[1][2]).toBe("deleted");
      expect(sheets.Orders.rows[1][3]).toBe("");
      expect(sheets.Orders.rows[1][4]).toBe("");
      expect(sheets.Orders.rows[1][5]).toBe("");
      expect(sheets.Orders.rows[1][7]).toBe("");
      expect(sheets.Orders.rows[1][15]).toBe("");
      expect(sheets.Orders.rows[1][16]).toBe("");
      expect(sheets.Orders.rows[1][17]).toBe("");
      expect(sheets.Orders.setRichTextCalls).toHaveLength(0);
      expect(sheets.Gifts.rows[1][0]).toBe("");
      expect(sheets.Gifts.rows[1][2]).toBe("");
      expect(sheets.Gifts.rows[1][3]).toBe("");
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][2]).toBe("DELETE_ORDER_PERMANENT");
    });

    it("adminCreateTestOrder menambahkan order uji ke Orders & Gifts, menulis Audit, dan menampilkan tautan di alert", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["draft_days", "7"]);
      const env = setupGasGlobals({
        sheets,
        scriptProperties: {
          HMAC_SECRET: VALID_SECRET,
          ADMIN_SECRET: VALID_ADMIN_SECRET,
          SITE_URL: "https://hadiah.example.com/",
        },
        activeUserEmail: "qa@temuwaktu.id",
      });

      const { adminCreateTestOrder } = await import("../src/Code");
      adminCreateTestOrder();

      expect(sheets.Orders.rows).toHaveLength(2);
      expect(sheets.Gifts.rows).toHaveLength(2);
      expect(sheets.Orders.rows[1][2]).toBe("draft");
      expect(sheets.Orders.rows[1][6]).toBe(0);
      const orderCode = String(sheets.Orders.rows[1][0]);
      expect(orderCode).toMatch(/^TW-/);
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][1]).toBe("qa@temuwaktu.id");
      expect(sheets.Audit.rows[1][2]).toBe("CREATE_TEST_ORDER");
      expect(sheets.Audit.rows[1][3]).toBe(orderCode);

      const alertMsg = env.alertCalls[env.alertCalls.length - 1]?.join("\n") ?? "";
      expect(alertMsg).toContain(orderCode);
      expect(alertMsg).toContain(`https://hadiah.example.com/kelola/${orderCode}?t=`);
      expect(alertMsg).toContain(`https://hadiah.example.com/preview/${orderCode}?a=`);
      expect(alertMsg).toContain(`https://hadiah.example.com/kelola/${orderCode}?a=`);
    });
  });

  describe("cron.ts & adminInstallOrCheckDailyCronTrigger", () => {
    it("installOrCheckDailyCronTrigger() membuat 1 trigger harian (everyDays(1).atHour(3)), idempoten pada panggilan ke-2, dan membersihkan duplikat", async () => {
      const env = setupGasGlobals();
      const { installOrCheckDailyCronTrigger } = await import("../src/Code");

      // 1. Belum ada trigger -> created
      const r1 = installOrCheckDailyCronTrigger();
      expect(r1).toEqual({
        status: "created",
        triggerCount: 1,
        handler: "runDailyMaintenance",
        hour: 3,
      });
      expect(env.triggers).toHaveLength(1);
      expect(env.triggers[0]).toMatchObject({
        handlerFunction: "runDailyMaintenance",
        everyDays: 1,
        atHour: 3,
      });

      // 2. Panggilan ke-2 -> already_installed, tidak menambah duplikat
      const r2 = installOrCheckDailyCronTrigger();
      expect(r2).toEqual({
        status: "already_installed",
        triggerCount: 1,
        handler: "runDailyMaintenance",
        hour: 3,
      });
      expect(env.triggers).toHaveLength(1);

      // 3. Bila ada 2 trigger duplikat + 1 trigger lain -> deduplicated menjadi 1 trigger runDailyMaintenance, trigger lain tetap utuh
      vi.resetModules();
      const envDup = setupGasGlobals({
        initialTriggers: [
          { handlerFunction: "otherHandler" },
          { handlerFunction: "runDailyMaintenance", everyDays: 1, atHour: 3 },
          { handlerFunction: "runDailyMaintenance", everyDays: 1, atHour: 3 },
        ],
      });
      const codeMod2 = await import("../src/Code");
      const r3 = codeMod2.installOrCheckDailyCronTrigger();
      expect(r3).toEqual({
        status: "deduplicated",
        triggerCount: 1,
        handler: "runDailyMaintenance",
        hour: 3,
      });
      expect(
        envDup.triggers.filter((t) => t.handlerFunction === "runDailyMaintenance"),
      ).toHaveLength(1);
      expect(
        envDup.triggers.filter((t) => t.handlerFunction === "otherHandler"),
      ).toHaveLength(1);
    });

    it("adminInstallOrCheckDailyCronTrigger() memasang trigger melalui menu dan menampilkan ringkasan Bahasa Indonesia via ui.alert", async () => {
      const env = setupGasGlobals();
      const { adminInstallOrCheckDailyCronTrigger } = await import("../src/Code");

      adminInstallOrCheckDailyCronTrigger();
      expect(env.triggers).toHaveLength(1);
      expect(env.alertCalls).toHaveLength(1);
      expect(env.alertCalls[0].join(" ")).toContain("runDailyMaintenance");
      expect(env.alertCalls[0].join(" ")).toContain("03:00");

      adminInstallOrCheckDailyCronTrigger();
      expect(env.triggers).toHaveLength(1);
      expect(env.alertCalls).toHaveLength(2);
      expect(env.alertCalls[1].join(" ")).toContain("sudah terpasang");
    });

    it("runDailyMaintenance() memproses order kedaluwarsa di Sheets + Drive secara idempoten dan menulis Audit", async () => {
      const sheets = createEmptyDbSheets();
      sheets.Settings.rows.push(["grace_days", "30"]);
      const pastDraftIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
      const pastActiveIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

      sheets.Orders.rows.push(
        [
          "TW-CRQNDRF2",
          "birthday-story",
          "draft",
          "hash-d",
          "Buyer D",
          "628111",
          35000,
          "",
          "",
          "",
          "",
          "",
          pastDraftIso,
          pastDraftIso,
          pastDraftIso,
          "",
          "drv_cron_fld_1",
          "",
        ],
        [
          "TW-CRQNACT2",
          "birthday-story",
          "active",
          "hash-a",
          "Buyer A",
          "628222",
          35000,
          "",
          "",
          "",
          "",
          "",
          "",
          pastDraftIso,
          pastDraftIso,
          "pidcronact23",
          "",
          "",
        ],
      );
      sheets.Gifts.rows.push(
        [
          "",
          "TW-CRQNDRF2",
          "",
          "{}",
          "{}",
          "",
          "",
          "",
          "",
          "",
          false,
          0,
          "",
          "",
        ],
        [
          "pidcronact23",
          "TW-CRQNACT2",
          "",
          "{}",
          "{}",
          "",
          "",
          "",
          pastDraftIso,
          pastActiveIso,
          false,
          0,
          "",
          "",
        ],
      );

      const removedIds: string[] = [];
      setupGasGlobals({
        sheets,
        driveRemoveHandler: (fileId) => {
          removedIds.push(fileId);
        },
      });

      const { runDailyMaintenance } = await import("../src/Code");
      const first = runDailyMaintenance();

      expect(first.ok).toBe(true);
      expect(first.draftsDeleted).toBe(1);
      expect(first.giftsExpired).toBe(1);
      expect(first.expiredDeleted).toBe(0);
      expect(removedIds).toEqual(["drv_cron_fld_1"]);
      expect(sheets.Orders.rows[1][2]).toBe("deleted");
      expect(sheets.Orders.rows[1][4]).toBe("");
      expect(sheets.Orders.rows[2][2]).toBe("expired");
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][1]).toBe("system-cron");
      expect(sheets.Audit.rows[1][2]).toBe("CRON_DAILY_MAINTENANCE");

      const second = runDailyMaintenance();
      expect(second.draftsDeleted).toBe(0);
      expect(second.giftsExpired).toBe(0);
      expect(second.expiredDeleted).toBe(0);
      expect(removedIds).toHaveLength(1);
      expect(sheets.Audit.rows).toHaveLength(3);
    });

    it("runDriveReconciliationCheck, adminRunDriveReconciliationCheck, dan cleanupOrphanDriveFiles menjaga folder inti dan membersihkan objek yatim", async () => {
      const sheets = createEmptyDbSheets();
      const removedIds: string[] = [];
      const env = setupGasGlobals({
        sheets,
        scriptProperties: { DRIVE_ROOT_FOLDER_ID: "mock-root-folder" },
        activeUserEmail: "owner@temuwaktu.id",
        driveRemoveHandler: (fileId) => {
          removedIds.push(fileId);
          const f = env.fileById.get(fileId);
          if (f) {
            f.removed = true;
          }
        },
      });

      const rootFolder = DriveApp.getFolderById("mock-root-folder");
      const ordersFolder = rootFolder.createFolder("orders");
      const proofsFolder = rootFolder.createFolder("payment-proofs");

      // Order aktif beserta foto dan bukti bayar valid
      const keepFolder = ordersFolder.createFolder("TW-KEEP1111");
      const keepPhoto = keepFolder.createFile(Utilities.newBlob([1, 2], "image/jpeg", "keep.jpg"));
      const keepProof = proofsFolder.createFile(Utilities.newBlob([3, 4], "image/png", "proof-keep.png"));

      // Objek yatim: folder + foto + bukti bayar tanpa order non-deleted
      const orphanFolder = ordersFolder.createFolder("TW-ORPH9999");
      const orphanPhoto = orphanFolder.createFile(Utilities.newBlob([5, 6], "image/jpeg", "orphan.jpg"));
      const orphanProof = proofsFolder.createFile(Utilities.newBlob([7, 8], "image/png", "proof-orphan.png"));

      // Folder inti terproteksi yang tidak sengaja ada di dalam orders/ tidak boleh pernah disentuh/dihapus
      const nestedProtectedFolder = ordersFolder.createFolder("payment-proofs");

      sheets.Orders.rows.push([
        "TW-KEEP1111",
        "birthday-story",
        "active",
        "hash-k",
        "Buyer Keep",
        "628111",
        35000,
        keepProof.getId(),
        "2026-12-01T00:00:00.000Z",
        "",
        "",
        "2026-12-01T00:00:00.000Z",
        "",
        "2026-12-01T00:00:00.000Z",
        "2026-12-01T00:00:00.000Z",
        "pidkeep11111",
        keepFolder.getId(),
        "",
      ]);
      sheets.Assets.rows.push([
        "ast_keep_1",
        "TW-KEEP1111",
        "photo",
        keepPhoto.getId(),
        "image/jpeg",
        1024,
        "2026-12-01T00:00:00.000Z",
      ]);

      const {
        runDriveReconciliationCheck,
        adminRunDriveReconciliationCheck,
        cleanupOrphanDriveFiles,
      } = await import("../src/Code");

      // 1. Dry-run check tidak menghapus Drive & menulis Audit RECONCILE_DRIVE_DRY_RUN
      const dryReport = runDriveReconciliationCheck();
      expect(dryReport.ok).toBe(true);
      expect(dryReport.dryRun).toBe(true);
      expect(dryReport.orphanFileCount).toBe(2);
      expect(dryReport.orphanFolderCount).toBe(1);
      expect(removedIds).toEqual([]);
      expect(sheets.Audit.rows).toHaveLength(2);
      expect(sheets.Audit.rows[1][2]).toBe("RECONCILE_DRIVE_DRY_RUN");

      // 2. Menu admin wrapper memanggil dry-run dan menampilkan ui.alert Bahasa Indonesia
      adminRunDriveReconciliationCheck();
      expect(removedIds).toEqual([]);
      expect(env.alertCalls.length).toBeGreaterThanOrEqual(1);
      const alertText = env.alertCalls[env.alertCalls.length - 1].join("\n");
      expect(alertText).toContain("File yatim ditemukan: 2");
      expect(alertText).toContain("Folder yatim ditemukan: 1");

      // 3. Cleanup dengan opts { batchLimit: 1 } meneruskan opsi dan berhenti setelah 1 file
      const partialCleanupReport = cleanupOrphanDriveFiles({ batchLimit: 1 });
      expect(partialCleanupReport.ok).toBe(true);
      expect(partialCleanupReport.dryRun).toBe(false);
      expect(partialCleanupReport.deletedFileCount).toBe(1);
      expect(partialCleanupReport.deletedFolderCount).toBe(0);
      expect(partialCleanupReport.stoppedEarly).toBe(true);
      expect(removedIds).toEqual([orphanPhoto.getId()]);

      // 4. Cleanup penuh meneruskan sisa file yatim dulu lalu folder yatim, tidak menyentuh folder inti maupun order aktif
      removedIds.length = 0;
      const cleanupReport = cleanupOrphanDriveFiles();
      expect(cleanupReport.ok).toBe(true);
      expect(cleanupReport.dryRun).toBe(false);
      expect(cleanupReport.deletedFileCount).toBe(1);
      expect(cleanupReport.deletedFolderCount).toBe(1);
      expect(cleanupReport.stoppedEarly).toBe(false);
      expect(removedIds).toEqual([
        orphanProof.getId(),
        orphanFolder.getId(),
      ]);
      expect(removedIds).not.toContain(env.rootFolderState.id);
      expect(removedIds).not.toContain(ordersFolder.getId());
      expect(removedIds).not.toContain(proofsFolder.getId());
      expect(removedIds).not.toContain(nestedProtectedFolder.getId());
      expect(removedIds).not.toContain(keepFolder.getId());
      expect(removedIds).not.toContain(keepPhoto.getId());
      expect(removedIds).not.toContain(keepProof.getId());
      expect(sheets.Audit.rows[sheets.Audit.rows.length - 1][2]).toBe(
        "RECONCILE_DRIVE_CLEANUP",
      );
    });
  });
});
