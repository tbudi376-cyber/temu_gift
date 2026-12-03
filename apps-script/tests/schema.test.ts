import { describe, expect, it } from "vitest";
import {
  DEFAULT_MUSIC_ROWS,
  DEFAULT_SETTINGS_ROWS,
  DEFAULT_TEMPLATES_ROWS,
  SHEET_SCHEMAS,
  inspectHeaderRow,
  sanitizeCellForSheet,
  shouldSeedDefaultRows,
} from "../src/core/schema";

describe("SHEET_SCHEMAS", () => {
  it("mendefinisikan tepat 8 tab sesuai docs/ARCHITECTURE.md §4", () => {
    const names = SHEET_SCHEMAS.map((s) => s.name);
    expect(names).toEqual([
      "Templates",
      "Orders",
      "Gifts",
      "Assets",
      "Music",
      "Reports",
      "Settings",
      "Audit",
    ]);
  });

  it("memiliki kolom header persis sesuai spesifikasi", () => {
    const byName = Object.fromEntries(
      SHEET_SCHEMAS.map((s) => [s.name, s.headers]),
    );

    expect(byName.Templates).toEqual([
      "id",
      "name",
      "description",
      "schema_version",
      "is_active",
      "sort_order",
    ]);
    expect(byName.Orders).toEqual([
      "order_code",
      "template_id",
      "status",
      "manage_token_hash",
      "buyer_name",
      "buyer_whatsapp",
      "price_idr",
      "payment_proof_file_id",
      "paid_at",
      "reviewed_at",
      "reject_reason",
      "accepted_terms_at",
      "draft_expires_at",
      "created_at",
      "updated_at",
      "public_id",
      "drive_folder_id",
      "admin_preview_link",
    ]);
    expect(byName.Gifts).toEqual([
      "public_id",
      "order_code",
      "custom_slug",
      "content_json",
      "theme_json",
      "password_hash",
      "password_salt",
      "password_hint",
      "activated_at",
      "expires_at",
      "is_suspended",
      "view_count",
      "first_viewed_at",
      "last_viewed_at",
    ]);
    expect(byName.Assets).toEqual([
      "asset_id",
      "order_code",
      "kind",
      "drive_file_id",
      "mime",
      "size_bytes",
      "created_at",
    ]);
    expect(byName.Music).toEqual([
      "track_id",
      "title",
      "artist",
      "license_source",
      "license_url",
      "file_path",
      "mood",
      "duration_sec",
      "is_active",
    ]);
    expect(byName.Reports).toEqual([
      "report_id",
      "public_id",
      "reason",
      "note",
      "status",
      "created_at",
    ]);
    expect(byName.Settings).toEqual(["key", "value"]);
    expect(byName.Audit).toEqual([
      "timestamp",
      "admin_email",
      "action",
      "order_code",
      "detail",
    ]);
  });

  it("menyiapkan seed default Templates dan Settings yang cocok dengan jumlah kolom", () => {
    const templatesSchema = SHEET_SCHEMAS.find((s) => s.name === "Templates");
    const settingsSchema = SHEET_SCHEMAS.find((s) => s.name === "Settings");
    expect(templatesSchema).toBeDefined();
    expect(settingsSchema).toBeDefined();

    expect(DEFAULT_TEMPLATES_ROWS.map((row) => row[0])).toEqual([
      "birthday-story",
      "anniversary",
      "greeting-lite",
    ]);
    for (const row of DEFAULT_TEMPLATES_ROWS) {
      expect(row).toHaveLength(templatesSchema!.headers.length);
    }

    expect(DEFAULT_SETTINGS_ROWS.map((row) => row[0])).toEqual([
      "price_idr",
      "active_days",
      "draft_days",
      "grace_days",
      "admin_wa",
      "qris_url",
      "pay_instructions",
      "terms_version",
    ]);
    for (const row of DEFAULT_SETTINGS_ROWS) {
      expect(row).toHaveLength(settingsSchema!.headers.length);
    }
  });

  it("menyiapkan DEFAULT_MUSIC_ROWS dengan 2 lagu orisinal CC0 sesuai skema 9 kolom tab Music", () => {
    const musicSchema = SHEET_SCHEMAS.find((s) => s.name === "Music");
    expect(musicSchema).toBeDefined();
    expect(DEFAULT_MUSIC_ROWS).toHaveLength(2);
    expect(DEFAULT_MUSIC_ROWS.map((row) => row[0])).toEqual([
      "tw-hangat-senja",
      "tw-langkah-manis",
    ]);

    for (const row of DEFAULT_MUSIC_ROWS) {
      expect(row).toHaveLength(musicSchema!.headers.length);
      expect(row[3].trim().length).toBeGreaterThan(0);
      expect(row[4].trim().length).toBeGreaterThan(0);
      expect(row[5].startsWith("/music/")).toBe(true);
      expect(row[5].endsWith(".mp3")).toBe(true);
      expect(row[7]).toBeGreaterThan(0);
      expect(row[8]).toBe(true);
    }
  });
});

describe("inspectHeaderRow", () => {
  it("mengembalikan empty bila baris header kosong seluruhnya", () => {
    expect(inspectHeaderRow(["key", "value"], [])).toEqual({ status: "empty" });
    expect(inspectHeaderRow(["key", "value"], ["", "   "])).toEqual({
      status: "empty",
    });
  });

  it("mengembalikan match bila header cocok termasuk mengabaikan sel kosong di kanan", () => {
    expect(inspectHeaderRow(["key", "value"], ["key", "value", "", ""])).toEqual({
      status: "match",
    });
  });

  it("mengembalikan mismatch dengan daftar kolom hilang, ekstra, dan urutan berbeda", () => {
    const result = inspectHeaderRow(
      ["id", "name", "is_active"],
      ["id", "title", "is_active", "legacy_col"],
    );
    expect(result.status).toBe("mismatch");
    if (result.status === "mismatch") {
      expect(result.missing).toEqual(["name"]);
      expect(result.extra).toEqual(["title", "legacy_col"]);
      expect(result.actual).toEqual(["id", "title", "is_active", "legacy_col"]);
    }
  });
});

describe("shouldSeedDefaultRows", () => {
  it("hanya mengisi seed bila belum ada baris data (lastRow <= 1)", () => {
    expect(shouldSeedDefaultRows(0)).toBe(true);
    expect(shouldSeedDefaultRows(1)).toBe(true);
    expect(shouldSeedDefaultRows(2)).toBe(false);
    expect(shouldSeedDefaultRows(10)).toBe(false);
  });
});

describe("sanitizeCellForSheet", () => {
  it("memberikan awalan petik tunggal pada karakter trigger formula atau kontrol awal baris", () => {
    expect(sanitizeCellForSheet("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(sanitizeCellForSheet("+123")).toBe("'+123");
    expect(sanitizeCellForSheet("-abc")).toBe("'-abc");
    expect(sanitizeCellForSheet("@admin")).toBe("'@admin");
    expect(sanitizeCellForSheet("  =1+1")).toBe("'  =1+1");
    expect(sanitizeCellForSheet("\tfoo")).toBe("'\tfoo");
    expect(sanitizeCellForSheet("\rfoo")).toBe("'\rfoo");
    expect(sanitizeCellForSheet("\nfoo")).toBe("'\nfoo");
  });

  it("membiarkan nilai aman dan nilai yang sudah ter-escape tanpa modifikasi", () => {
    expect(sanitizeCellForSheet("")).toBe("");
    expect(sanitizeCellForSheet("Bimo + Sari")).toBe("Bimo + Sari");
    expect(sanitizeCellForSheet("user@example.com")).toBe("user@example.com");
    expect(sanitizeCellForSheet("'=SUM(A1)")).toBe("'=SUM(A1)");
    expect(sanitizeCellForSheet('{"meta":{}}')).toBe('{"meta":{}}');
  });
});
