export const MIN_CUSTOM_SLUG_LENGTH = 8;
export const MAX_CUSTOM_SLUG_LENGTH = 40;

const PUBLIC_ID_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const SLUG_SUFFIX_LENGTH = 4;
const MAX_BASE_LENGTH_WITH_SUFFIX = MAX_CUSTOM_SLUG_LENGTH - SLUG_SUFFIX_LENGTH - 1;
const MIN_BASE_LENGTH_WITH_SUFFIX = MIN_CUSTOM_SLUG_LENGTH - SLUG_SUFFIX_LENGTH - 1;
const FALLBACK_SLUG_BASE = "gift";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ADMIN_SEGMENT_PATTERN = /^admin\d*$/;

export type RandomBytesFn = (length: number) => Uint8Array;

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "administrator",
  "kelola",
  "preview",
  "lacak",
  "pesan",
  "sukses",
  "demo",
  "gift",
  "gifts",
  "temu-waktu",
  "temuwaktu",
  "syarat",
  "privasi",
  "api",
  "assets",
  "public",
  "static",
  "health",
  "status",
  "root",
  "support",
  "help",
  "login",
  "logout",
  "register",
  "auth",
  "oauth",
  "webhook",
  "system",
  "official",
  "staff",
  "moderator",
  "sysadmin",
  "superadmin",
  "cs",
  "customer-service",
  "helpdesk",
  "pembayaran",
  "verifikasi",
  "order",
  "orders",
  "robots",
  "sitemap",
  "favicon",
  "g",
]);

const RESERVED_SEGMENTS: ReadonlySet<string> = new Set([
  "admin",
  "administrator",
  "sysadmin",
  "superadmin",
  "moderator",
  "root",
  "system",
  "official",
  "staff",
  "support",
  "helpdesk",
  "cs",
  "temuwaktu",
  "oauth",
  "webhook",
  "api",
]);

const PROFANITY_SEGMENTS: ReadonlySet<string> = new Set([
  // Bahasa Indonesia
  "anjing",
  "anjir",
  "anjay",
  "anjrit",
  "asu",
  "babi",
  "bajingan",
  "banci",
  "bangke",
  "bangsat",
  "bego",
  "bejad",
  "bencong",
  "biadab",
  "bodoh",
  "bokep",
  "brengsek",
  "coli",
  "colmek",
  "cuk",
  "cukimai",
  "dongo",
  "entot",
  "goblog",
  "goblok",
  "idiot",
  "jablay",
  "jancok",
  "jancuk",
  "jembut",
  "kampret",
  "keparat",
  "kimak",
  "kntl",
  "kontol",
  "kunyuk",
  "lonte",
  "memek",
  "mmk",
  "monyet",
  "ngentot",
  "ngewe",
  "ngtd",
  "pantek",
  "pelacur",
  "pepek",
  "perek",
  "pukimak",
  "setan",
  "sialan",
  "sinting",
  "sundal",
  "tai",
  "taik",
  "tetek",
  "titit",
  "togel",
  "toket",
  "tolol",
  // Bahasa Inggris
  "ass",
  "asshole",
  "bastard",
  "bitch",
  "bitches",
  "blowjob",
  "boob",
  "boobs",
  "cock",
  "cunt",
  "damn",
  "dick",
  "dildo",
  "fag",
  "faggot",
  "fuck",
  "fucker",
  "fucking",
  "motherfucker",
  "nigga",
  "nigger",
  "nsfw",
  "penis",
  "porn",
  "porno",
  "pussy",
  "rape",
  "rapist",
  "sex",
  "sexy",
  "shit",
  "shitty",
  "slut",
  "tit",
  "tits",
  "vagina",
  "whore",
  "xxx",
]);

export type CustomSlugValidationResult =
  | { ok: true; slug: string }
  | { ok: false; error: string };

function defaultRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    return cryptoObj.getRandomValues(bytes);
  }
  for (let i = 0; i < length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

function sampleSuffix(randomBytes: RandomBytesFn, length: number): string {
  const alphabetLen = PUBLIC_ID_ALPHABET.length;
  const limit = Math.floor(256 / alphabetLen) * alphabetLen;
  const maxBatches = Math.max(32, length * 32);

  let out = "";
  let batches = 0;

  while (out.length < length) {
    if (batches >= maxBatches) {
      throw new Error("Sumber byte acak terus menghasilkan nilai di luar batas.");
    }
    batches += 1;

    const batch = randomBytes(length - out.length);
    for (let i = 0; i < batch.length && out.length < length; i += 1) {
      const byte = batch[i];
      if (byte < limit) {
        out += PUBLIC_ID_ALPHABET[byte % alphabetLen];
      }
    }
  }

  return out;
}

/**
 * Menormalkan input teks bebas menjadi kandidat slug huruf kecil dengan pemisah `-` tunggal.
 */
export function normalizeSlugInput(raw: string): string {
  if (typeof raw !== "string") {
    return "";
  }
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function containsReservedOrProfaneTerm(slug: string): boolean {
  if (RESERVED_SLUGS.has(slug)) {
    return true;
  }
  if (
    slug.startsWith("temu-waktu-") ||
    slug.endsWith("-temu-waktu") ||
    slug.includes("-temu-waktu-")
  ) {
    return true;
  }

  const segments = slug.split("-");
  for (const segment of segments) {
    if (
      RESERVED_SEGMENTS.has(segment) ||
      ADMIN_SEGMENT_PATTERN.test(segment) ||
      PROFANITY_SEGMENTS.has(segment)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Memvalidasi format, panjang (8-40 karakter), kata terlarang sistem, dan kata kasar pada slug kustom.
 */
export function validateCustomSlug(raw: unknown): CustomSlugValidationResult {
  if (typeof raw !== "string") {
    return { ok: false, error: "Slug kustom harus berupa teks." };
  }

  const slug = raw.trim().toLowerCase();
  if (slug.length === 0) {
    return { ok: false, error: "Slug kustom tidak boleh kosong." };
  }

  if (!SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      error:
        "Slug kustom hanya boleh berisi huruf kecil a-z, angka 0-9, dan tanda hubung (-) tunggal di tengah.",
    };
  }

  if (containsReservedOrProfaneTerm(slug)) {
    return {
      ok: false,
      error:
        "Slug tersebut tidak dapat digunakan karena termasuk kata khusus atau terlarang.",
    };
  }

  if (slug.length < MIN_CUSTOM_SLUG_LENGTH) {
    return {
      ok: false,
      error: `Slug kustom minimal ${MIN_CUSTOM_SLUG_LENGTH} karakter.`,
    };
  }

  if (slug.length > MAX_CUSTOM_SLUG_LENGTH) {
    return {
      ok: false,
      error: `Slug kustom maksimal ${MAX_CUSTOM_SLUG_LENGTH} karakter.`,
    };
  }

  return { ok: true, slug };
}

/**
 * Menambahkan akhiran acak 4 karakter sambil menjaga panjang akhir 8-40 karakter.
 */
export function appendRandomSlugSuffix(
  base: string,
  randomBytes: RandomBytesFn = defaultRandomBytes,
): string {
  const suffix = sampleSuffix(randomBytes, SLUG_SUFFIX_LENGTH);
  let cleanBase = normalizeSlugInput(base)
    .slice(0, MAX_BASE_LENGTH_WITH_SUFFIX)
    .replace(/-+$/g, "");

  if (cleanBase.length === 0) {
    cleanBase = FALLBACK_SLUG_BASE;
  } else if (cleanBase.length < MIN_BASE_LENGTH_WITH_SUFFIX) {
    cleanBase = `${FALLBACK_SLUG_BASE}-${cleanBase}`;
  }

  return `${cleanBase}-${suffix}`;
}
