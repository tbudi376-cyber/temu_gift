import { z } from "zod";
import { validateCustomSlug } from "@/lib/slug";
import { MOTION_STYLES, THEME_PRESET_IDS } from "@/lib/themes";
import { birthdayStoryContentSchema } from "@/templates/birthday-story/schema";

export const MAX_BUYER_NAME_LENGTH = 60;
export const MIN_ORDER_PASSWORD_LENGTH = 4;
export const MAX_ORDER_PASSWORD_LENGTH = 60;
export const MAX_PASSWORD_HINT_LENGTH = 80;

const WHATSAPP_NORMALIZED_REGEX = /^62[1-9]\d{7,12}$/;
const FORMULA_TRIGGER_CHARS = new Set(["=", "+", "-", "@"]);
const FORMULA_LEADING_CONTROL_CHARS = new Set(["\t", "\r", "\n"]);

/**
 * Mendeteksi awalan yang dapat memicu eksekusi formula pada Google Sheets.
 */
export function hasFormulaTriggerPrefix(value: string): boolean {
  if (value.length === 0) {
    return false;
  }
  if (FORMULA_LEADING_CONTROL_CHARS.has(value[0])) {
    return true;
  }
  const trimmedStart = value.trimStart();
  return trimmedStart.length > 0 && FORMULA_TRIGGER_CHARS.has(trimmedStart[0]);
}

/**
 * Menormalkan nomor WhatsApp Indonesia (0..., +62..., 62...) ke format 62... (10-15 digit).
 * Mengembalikan string kosong bila input mengandung huruf atau tidak valid.
 */
export function normalizeWhatsappNumber(raw: string): string {
  if (typeof raw !== "string") {
    return "";
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || /[A-Za-z]/.test(trimmed)) {
    return "";
  }

  const compact = trimmed.replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(compact)) {
    return "";
  }

  let digits = "";
  if (compact.startsWith("+")) {
    const afterPlus = compact.slice(1);
    if (!afterPlus.startsWith("62")) {
      return "";
    }
    digits = afterPlus;
  } else if (compact.startsWith("0")) {
    digits = `62${compact.slice(1)}`;
  } else if (compact.startsWith("62")) {
    digits = compact;
  } else {
    return "";
  }

  return WHATSAPP_NORMALIZED_REGEX.test(digits) ? digits : "";
}

export const buyerNameSchema = z
  .string({ message: "Nama pembeli harus berupa teks." })
  .transform((val, ctx) => {
    if (hasFormulaTriggerPrefix(val)) {
      ctx.addIssue({
        code: "custom",
        message:
          "Nama pembeli tidak boleh diawali karakter khusus (=, +, -, @).",
      });
      return z.NEVER;
    }
    const trimmed = val.trim();
    if (trimmed.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Nama pembeli tidak boleh kosong.",
      });
      return z.NEVER;
    }
    if (trimmed.length > MAX_BUYER_NAME_LENGTH) {
      ctx.addIssue({
        code: "custom",
        message: `Nama pembeli maksimal ${MAX_BUYER_NAME_LENGTH} karakter.`,
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const buyerWhatsappSchema = z
  .string({ message: "Nomor WhatsApp pembeli harus berupa teks." })
  .transform((val, ctx) => {
    const trimmed = val.trim();
    if (trimmed.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Nomor WhatsApp pembeli tidak boleh kosong.",
      });
      return z.NEVER;
    }
    const normalized = normalizeWhatsappNumber(trimmed);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message:
          "Nomor WhatsApp tidak valid. Gunakan nomor Indonesia (contoh: 081234567890).",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const buyerContactSchema = z.object({
  buyerName: buyerNameSchema,
  buyerWhatsapp: buyerWhatsappSchema,
});

export const orderPasswordValueSchema = z
  .string({ message: "Kata sandi harus berupa teks." })
  .default("")
  .superRefine((val, ctx) => {
    if (val.length === 0) {
      return;
    }
    if (val.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Kata sandi tidak boleh hanya berisi spasi.",
      });
      return;
    }
    if (val.length < MIN_ORDER_PASSWORD_LENGTH) {
      ctx.addIssue({
        code: "custom",
        message: `Kata sandi minimal ${MIN_ORDER_PASSWORD_LENGTH} karakter.`,
      });
    }
    if (val.length > MAX_ORDER_PASSWORD_LENGTH) {
      ctx.addIssue({
        code: "custom",
        message: `Kata sandi maksimal ${MAX_ORDER_PASSWORD_LENGTH} karakter.`,
      });
    }
  });

export const orderPasswordHintSchema = z
  .string({ message: "Petunjuk kata sandi harus berupa teks." })
  .default("")
  .transform((val, ctx) => {
    if (hasFormulaTriggerPrefix(val)) {
      ctx.addIssue({
        code: "custom",
        message:
          "Petunjuk kata sandi tidak boleh diawali karakter khusus (=, +, -, @).",
      });
      return z.NEVER;
    }
    const trimmed = val.trim();
    if (trimmed.length > MAX_PASSWORD_HINT_LENGTH) {
      ctx.addIssue({
        code: "custom",
        message: `Petunjuk kata sandi maksimal ${MAX_PASSWORD_HINT_LENGTH} karakter.`,
      });
      return z.NEVER;
    }
    return trimmed;
  });

export const orderPasswordSchema = z.object({
  password: orderPasswordValueSchema,
  passwordHint: orderPasswordHintSchema,
});

export const customSlugSchema = z
  .string({ message: "Slug kustom harus berupa teks." })
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) {
      return "";
    }
    const trimmed = val.trim().toLowerCase();
    if (trimmed.length === 0) {
      return "";
    }
    const validated = validateCustomSlug(trimmed);
    if (!validated.ok) {
      ctx.addIssue({
        code: "custom",
        message: validated.error,
      });
      return z.NEVER;
    }
    return validated.slug;
  });

export const themeConfigSchema = z.object(
  {
    presetId: z.enum(THEME_PRESET_IDS, {
      message: `Preset tema tidak valid. Pilih salah satu dari: ${THEME_PRESET_IDS.join(", ")}.`,
    }),
    motion: z.enum(MOTION_STYLES, {
      message: `Gaya gerak tidak valid. Pilih salah satu dari: ${MOTION_STYLES.join(", ")}.`,
    }),
  },
  { message: "Konfigurasi tema harus berupa objek." },
);

export function createOrderSubmitSchema<T>(
  contentSchema: z.ZodType<T, unknown>,
) {
  return z.object({
    buyerName: buyerNameSchema,
    buyerWhatsapp: buyerWhatsappSchema,
    content: contentSchema,
    theme: themeConfigSchema,
    customSlug: customSlugSchema,
    password: orderPasswordValueSchema,
    passwordHint: orderPasswordHintSchema,
    acceptedTerms: z.literal(true, {
      message:
        "Anda wajib menyetujui Syarat Layanan dan Kebijakan Privasi sebelum mengirim order.",
    }),
  });
}

export const orderSubmitSchema = createOrderSubmitSchema(
  birthdayStoryContentSchema,
);

export type OrderSubmitInput = z.infer<typeof orderSubmitSchema>;

/**
 * Memformat angka menjadi format Rupiah ringkas tanpa desimal (contoh: Rp35.000).
 */
export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "Rp0";
  }
  const rounded = Math.round(amount);
  const isNegative = rounded < 0;
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return isNegative ? `-Rp${formatted}` : `Rp${formatted}`;
}

/**
 * Membangun tautan WhatsApp "Simpan ke WhatsApp saya" berisi Kode Order & Tautan Kelola ter-encode.
 */
export function buildSaveToWhatsappUrl(input: {
  buyerWhatsapp: string;
  orderCode: string;
  manageUrl: string;
  priceIdr?: number;
}): string {
  const normalizedWa = normalizeWhatsappNumber(input.buyerWhatsapp);
  const lines = [
    "Simpan detail order Temu Waktu Gift saya:",
    `Kode Order: ${input.orderCode.trim()}`,
    ...(typeof input.priceIdr === "number" && Number.isFinite(input.priceIdr)
      ? [`Nominal Paket: ${formatRupiah(input.priceIdr)}`]
      : []),
    `Tautan Kelola: ${input.manageUrl.trim()}`,
    "",
    "Simpan pesan ini agar mudah melanjutkan pengisian, melihat preview, dan mengunggah bukti pembayaran.",
  ];
  const baseUrl = normalizedWa
    ? `https://wa.me/${normalizedWa}`
    : "https://wa.me/";
  return `${baseUrl}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/**
 * Membangun tautan WhatsApp konfirmasi pembayaran ke Admin berisi Kode Order, atau null bila nomor admin tidak valid.
 */
export function buildAdminConfirmWhatsappUrl(input: {
  adminWa: string;
  orderCode: string;
  buyerName?: string;
}): string | null {
  const normalizedAdminWa = normalizeWhatsappNumber(input.adminWa);
  if (!normalizedAdminWa) {
    return null;
  }

  const cleanOrderCode = input.orderCode.trim();
  const cleanBuyerName = input.buyerName?.trim() ?? "";

  const greeting = cleanBuyerName
    ? `Halo Admin Temu Waktu, saya ${cleanBuyerName} ingin mengonfirmasi pembayaran order.`
    : "Halo Admin Temu Waktu, saya ingin mengonfirmasi pembayaran order.";

  const text = `${greeting}\nKode Order: ${cleanOrderCode}`;
  return `https://wa.me/${normalizedAdminWa}?text=${encodeURIComponent(text)}`;
}
