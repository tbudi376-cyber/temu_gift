export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

export const MAX_PHOTO_BYTES = 1_048_576; // 1 MB
export const MAX_PAYMENT_PROOF_BYTES = 2_097_152; // 2 MB

const ALLOWED_IMAGE_MIME_SET: ReadonlySet<string> = new Set(ALLOWED_IMAGE_MIMES);

const MIME_TO_EXTENSION: Record<AllowedImageMime, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const BASE64_LOOKUP = (() => {
  const table = new Int16Array(128);
  table.fill(-1);
  for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
    table[BASE64_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

const MAX_FILENAME_STEM_LENGTH = 64;

function decodeBase64CharCode(code: number): number {
  if (code < 0 || code >= 128) {
    return -1;
  }
  return BASE64_LOOKUP[code];
}

export function isAllowedImageMime(value: unknown): value is AllowedImageMime {
  return typeof value === "string" && ALLOWED_IMAGE_MIME_SET.has(value);
}

/**
 * Mendekode string base64 standar (RFC 4648, dengan padding) menjadi Uint8Array
 * tanpa memakai Buffer/atob. Batas ukuran diperiksa sebelum alokasi buffer penuh.
 */
export function decodeStandardBase64(
  raw: string,
  maxBytes: number,
): { ok: true; bytes: Uint8Array } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Data gambar harus berupa teks base64." };
  }
  if (typeof maxBytes !== "number" || !Number.isFinite(maxBytes) || maxBytes <= 0) {
    return { ok: false, error: "Batas ukuran gambar tidak valid." };
  }

  const maxEncodedLength = Math.ceil(maxBytes / 3) * 4;
  // Tolak string super-panjang lebih awal sebelum membuat salinan tanpa spasi
  if (raw.length > maxEncodedLength * 4) {
    return { ok: false, error: "Ukuran gambar melebihi batas maksimum." };
  }

  const clean = raw.replace(/\s+/g, "");
  if (clean.length === 0) {
    return { ok: false, error: "Data gambar kosong." };
  }
  if (clean.length % 4 !== 0) {
    return { ok: false, error: "Format base64 tidak valid." };
  }
  if (clean.length > maxEncodedLength) {
    return { ok: false, error: "Ukuran gambar melebihi batas maksimum." };
  }

  let padding = 0;
  if (clean.endsWith("==")) {
    padding = 2;
  } else if (clean.endsWith("=")) {
    padding = 1;
  }

  const decodedLength = (clean.length / 4) * 3 - padding;
  if (decodedLength <= 0) {
    return { ok: false, error: "Format base64 tidak valid." };
  }
  if (decodedLength > maxBytes) {
    return { ok: false, error: "Ukuran gambar melebihi batas maksimum." };
  }

  const bytes = new Uint8Array(decodedLength);
  let outIndex = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const isLastBlock = i + 4 === clean.length;
    const v0 = decodeBase64CharCode(clean.charCodeAt(i));
    const v1 = decodeBase64CharCode(clean.charCodeAt(i + 1));
    if (v0 < 0 || v1 < 0) {
      return { ok: false, error: "Format base64 tidak valid." };
    }

    const c2 = clean.charCodeAt(i + 2);
    const c3 = clean.charCodeAt(i + 3);
    const v2 = isLastBlock && padding === 2 ? 0 : decodeBase64CharCode(c2);
    const v3 = isLastBlock && padding >= 1 ? 0 : decodeBase64CharCode(c3);

    if (v2 < 0 || v3 < 0) {
      return { ok: false, error: "Format base64 tidak valid." };
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    bytes[outIndex] = (triple >> 16) & 0xff;
    outIndex += 1;

    if (outIndex < decodedLength) {
      bytes[outIndex] = (triple >> 8) & 0xff;
      outIndex += 1;
    }
    if (outIndex < decodedLength) {
      bytes[outIndex] = triple & 0xff;
      outIndex += 1;
    }
  }

  return { ok: true, bytes };
}

/**
 * Memeriksa magic bytes aktual gambar (JPEG, PNG, WebP).
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array,
): AllowedImageMime | null {
  if (!(bytes instanceof Uint8Array) || bytes.length < 3) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function getMaxPhotosForTemplate(templateId: string): number {
  switch (templateId) {
    case "birthday-story":
      return 12;
    case "anniversary":
      return 12;
    case "greeting-lite":
      return 4;
    default:
      return 12;
  }
}

function sanitizeImageFilename(
  filename: unknown,
  detectedMime: AllowedImageMime,
  fallbackPrefix: "photo" | "bukti-bayar",
): string {
  const ext = MIME_TO_EXTENSION[detectedMime];
  let stem = "";

  if (typeof filename === "string") {
    const rawBase = filename.trim().split(/[/\\]+/).pop() ?? "";
    const withoutExt = rawBase.replace(/\.[^.]+$/, "");
    stem = withoutExt
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^[-_]+|[-_]+$/g, "")
      .slice(0, MAX_FILENAME_STEM_LENGTH)
      .replace(/[-_]+$/g, "");
  }

  return `${stem || fallbackPrefix}${ext}`;
}

export function validateUploadedImage(input: {
  filename?: unknown;
  mime?: unknown;
  dataBase64?: unknown;
  maxBytes: number;
  fallbackPrefix: "photo" | "bukti-bayar";
}):
  | {
      ok: true;
      bytes: Uint8Array;
      mime: AllowedImageMime;
      sizeBytes: number;
      safeFilename: string;
    }
  | { ok: false; error: string } {
  const normalizedMime =
    typeof input.mime === "string" ? input.mime.trim().toLowerCase() : "";

  if (!isAllowedImageMime(normalizedMime)) {
    return {
      ok: false,
      error: "Format gambar harus JPEG, PNG, atau WebP.",
    };
  }

  if (typeof input.dataBase64 !== "string") {
    return {
      ok: false,
      error: "Data gambar harus berupa teks base64.",
    };
  }

  const trimmedData = input.dataBase64.trim();
  let base64Payload = trimmedData;

  if (/^data:/i.test(trimmedData)) {
    const dataUriMatch = /^data:([^;,]+);base64,([\s\S]*)$/i.exec(trimmedData);
    if (!dataUriMatch) {
      return {
        ok: false,
        error: "Format data URI gambar tidak valid.",
      };
    }

    const uriMime = dataUriMatch[1].trim().toLowerCase();
    if (!isAllowedImageMime(uriMime)) {
      return {
        ok: false,
        error: "Format gambar pada data URI harus JPEG, PNG, atau WebP.",
      };
    }
    if (uriMime !== normalizedMime) {
      return {
        ok: false,
        error: "Tipe MIME data URI tidak sesuai dengan tipe gambar yang dikirim.",
      };
    }

    base64Payload = dataUriMatch[2];
  }

  const decoded = decodeStandardBase64(base64Payload, input.maxBytes);
  if (!decoded.ok) {
    return decoded;
  }

  const detectedMime = detectImageMimeFromBytes(decoded.bytes);
  if (detectedMime === null) {
    return {
      ok: false,
      error: "Isi berkas bukan gambar JPEG, PNG, atau WebP yang valid.",
    };
  }

  if (detectedMime !== normalizedMime) {
    return {
      ok: false,
      error: "Tipe MIME berkas tidak sesuai dengan isi gambar sebenarnya.",
    };
  }

  return {
    ok: true,
    bytes: decoded.bytes,
    mime: detectedMime,
    sizeBytes: decoded.bytes.length,
    safeFilename: sanitizeImageFilename(
      input.filename,
      detectedMime,
      input.fallbackPrefix,
    ),
  };
}
