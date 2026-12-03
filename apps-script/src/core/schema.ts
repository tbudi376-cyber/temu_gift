export interface SheetSchema {
  readonly name: string;
  readonly headers: readonly string[];
}

export const SHEET_SCHEMAS: readonly SheetSchema[] = [
  {
    name: "Templates",
    headers: [
      "id",
      "name",
      "description",
      "schema_version",
      "is_active",
      "sort_order",
    ],
  },
  {
    name: "Orders",
    headers: [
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
    ],
  },
  {
    name: "Gifts",
    headers: [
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
    ],
  },
  {
    name: "Assets",
    headers: [
      "asset_id",
      "order_code",
      "kind",
      "drive_file_id",
      "mime",
      "size_bytes",
      "created_at",
    ],
  },
  {
    name: "Music",
    headers: [
      "track_id",
      "title",
      "artist",
      "license_source",
      "license_url",
      "file_path",
      "mood",
      "duration_sec",
      "is_active",
    ],
  },
  {
    name: "Reports",
    headers: [
      "report_id",
      "public_id",
      "reason",
      "note",
      "status",
      "created_at",
    ],
  },
  {
    name: "Settings",
    headers: ["key", "value"],
  },
  {
    name: "Audit",
    headers: ["timestamp", "admin_email", "action", "order_code", "detail"],
  },
] as const;

export const DEFAULT_TEMPLATES_ROWS: readonly (readonly (
  | string
  | number
  | boolean
)[])[] = [
  [
    "birthday-story",
    "Birthday Story",
    "Kejutan ulang tahun bertahap dengan intro sinematik, kuis ringan, surat, dan penutup polaroid.",
    1,
    true,
    1,
  ],
  [
    "anniversary",
    "Anniversary",
    "Cerita perjalanan hubungan bergaya scroll dengan linimasa momen, galeri foto, surat, dan pertanyaan interaktif.",
    1,
    true,
    2,
  ],
  [
    "greeting-lite",
    "Greeting Lite",
    "Ucapan personal ringkas dan hangat untuk berbagai momen seperti terima kasih, selamat, maaf, atau semangat.",
    1,
    true,
    3,
  ],
] as const;

export const DEFAULT_SETTINGS_ROWS: readonly (readonly [string, string])[] = [
  ["price_idr", "35000"],
  ["active_days", "365"],
  ["draft_days", "7"],
  ["grace_days", "30"],
  ["admin_wa", ""],
  ["qris_url", ""],
  [
    "pay_instructions",
    "Silakan lakukan pembayaran via QRIS atau transfer sesuai nominal, lalu unggah bukti pembayaran.",
  ],
  ["terms_version", "2026-10-v1"],
] as const;

export const DEFAULT_MUSIC_ROWS: readonly (readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  boolean,
])[] = [
  [
    "tw-hangat-senja",
    "Hangat Senja",
    "Temu Waktu Studio",
    "CC0 1.0 / Orisinal Temu Waktu Gift",
    "https://creativecommons.org/publicdomain/zero/1.0/",
    "/music/hangat-senja.mp3",
    "Hangat & Tenang",
    16,
    true,
  ],
  [
    "tw-langkah-manis",
    "Langkah Manis",
    "Temu Waktu Studio",
    "CC0 1.0 / Orisinal Temu Waktu Gift",
    "https://creativecommons.org/publicdomain/zero/1.0/",
    "/music/langkah-manis.mp3",
    "Ceria & Ringan",
    14,
    true,
  ],
] as const;

export type HeaderInspectionResult =
  | { status: "empty" }
  | { status: "match" }
  | {
      status: "mismatch";
      missing: string[];
      extra: string[];
      actual: string[];
      expected: string[];
    };

export function inspectHeaderRow(
  expected: readonly string[],
  actual: readonly unknown[],
): HeaderInspectionResult {
  const normalized = actual.map((cell) => String(cell ?? "").trim());

  let lastNonEmptyIndex = -1;
  for (let i = normalized.length - 1; i >= 0; i -= 1) {
    if (normalized[i].length > 0) {
      lastNonEmptyIndex = i;
      break;
    }
  }

  if (lastNonEmptyIndex === -1) {
    return { status: "empty" };
  }

  const trimmedActual = normalized.slice(0, lastNonEmptyIndex + 1);
  const exactMatch =
    trimmedActual.length === expected.length &&
    expected.every((col, idx) => trimmedActual[idx] === col);

  if (exactMatch) {
    return { status: "match" };
  }

  const actualSet = new Set(trimmedActual);
  const expectedSet = new Set(expected);

  const missing = expected.filter((col) => !actualSet.has(col));
  const extra = trimmedActual.filter((col) => col.length > 0 && !expectedSet.has(col));

  return {
    status: "mismatch",
    missing,
    extra,
    actual: trimmedActual,
    expected: [...expected],
  };
}

export function shouldSeedDefaultRows(lastRow: number): boolean {
  return lastRow <= 1;
}

const SHEET_FORMULA_TRIGGER_CHARS = new Set(["=", "+", "-", "@"]);
const SHEET_LEADING_CONTROL_CHARS = new Set(["\t", "\r", "\n"]);

/**
 * Mengamankan teks sebelum ditulis ke sel Google Sheets agar tidak dievaluasi sebagai formula.
 */
export function sanitizeCellForSheet(value: string): string {
  if (value.length === 0) {
    return value;
  }
  if (SHEET_LEADING_CONTROL_CHARS.has(value[0])) {
    return `'${value}`;
  }
  const trimmedStart = value.trimStart();
  if (
    trimmedStart.length > 0 &&
    SHEET_FORMULA_TRIGGER_CHARS.has(trimmedStart[0])
  ) {
    return `'${value}`;
  }
  return value;
}
