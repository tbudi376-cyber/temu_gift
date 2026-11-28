import {
  DEFAULT_SETTINGS_ROWS,
  DEFAULT_TEMPLATES_ROWS,
  SHEET_SCHEMAS,
  inspectHeaderRow,
  shouldSeedDefaultRows,
} from "./core/schema";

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

export interface SpikeSheetReadStats {
  sheetReadMs: number;
  templateRows: number;
  giftRows: number;
}

export function measureSheetReadForSpike(): SpikeSheetReadStats {
  const started = Date.now();
  const ss = getSpreadsheet();

  const templatesSheet = ss.getSheetByName("Templates");
  const giftsSheet = ss.getSheetByName("Gifts");

  let templateRows = 0;
  if (templatesSheet && templatesSheet.getLastRow() > 1) {
    const values = templatesSheet
      .getRange(2, 1, templatesSheet.getLastRow() - 1, 6)
      .getValues();
    templateRows = values.length;
  }

  let giftRows = 0;
  if (giftsSheet && giftsSheet.getLastRow() > 1) {
    const lastRow = Math.min(giftsSheet.getLastRow() - 1, 20);
    const values = giftsSheet.getRange(2, 1, lastRow, 3).getValues();
    giftRows = values.length;
  }

  return {
    sheetReadMs: Date.now() - started,
    templateRows,
    giftRows,
  };
}
