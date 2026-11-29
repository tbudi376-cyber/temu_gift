import imageCompression from "browser-image-compression";

export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

export type ImageUploadKind = "photo" | "payment_proof";

export const MAX_PHOTO_BYTES = 1_048_576; // 1 MB
export const MAX_PAYMENT_PROOF_BYTES = 2_097_152; // 2 MB

export interface CompressedUploadImage {
  filename: string;
  mime: AllowedImageMime;
  dataBase64: string;
  sizeBytes: number;
}

const ALLOWED_IMAGE_MIME_SET: ReadonlySet<string> = new Set(ALLOWED_IMAGE_MIMES);

function isAllowedImageMime(value: string): value is AllowedImageMime {
  return ALLOWED_IMAGE_MIME_SET.has(value);
}

function stripDataUriPrefix(raw: string): string {
  const commaIdx = raw.indexOf(",");
  if (/^data:/i.test(raw) && commaIdx !== -1) {
    return raw.slice(commaIdx + 1);
  }
  return raw;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, bytes.length);
    let chunkStr = "";
    for (let j = i; j < end; j += 1) {
      chunkStr += String.fromCharCode(bytes[j]);
    }
    parts.push(chunkStr);
  }

  return btoa(parts.join(""));
}

async function blobToBase64AndSize(
  blob: Blob,
): Promise<{ dataBase64: string; sizeBytes: number }> {
  if (typeof blob.arrayBuffer === "function") {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return {
      dataBase64: uint8ArrayToBase64(bytes),
      sizeBytes: bytes.byteLength,
    };
  }

  if (typeof FileReader !== "undefined") {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Gagal membaca data berkas gambar."));
        }
      };
      reader.onerror = () => {
        reject(new Error("Gagal membaca data berkas gambar."));
      };
      reader.readAsDataURL(blob);
    });
    const dataBase64 = stripDataUriPrefix(dataUrl).replace(/\s+/g, "");
    const padding = dataBase64.endsWith("==")
      ? 2
      : dataBase64.endsWith("=")
        ? 1
        : 0;
    const sizeBytes = Math.max(0, (dataBase64.length / 4) * 3 - padding);
    return { dataBase64, sizeBytes };
  }

  throw new Error("Peramban tidak mendukung pembacaan berkas gambar.");
}

/**
 * Memvalidasi tipe JPEG/PNG/WebP, mengompresi gambar di main thread (`useWebWorker: false`
 * demi kompatibilitas CSP ketat dan WhatsApp in-app browser), memeriksa batas ukuran,
 * serta mengembalikan payload base64 siap unggah tanpa prefiks data URI.
 */
export async function compressImageForUpload(
  file: File,
  kind: ImageUploadKind,
): Promise<CompressedUploadImage> {
  if (!(file instanceof Blob)) {
    throw new Error("Berkas gambar tidak valid.");
  }

  const inputMime = (file.type || "").trim().toLowerCase();
  if (!isAllowedImageMime(inputMime)) {
    throw new Error("Format gambar harus JPEG, PNG, atau WebP.");
  }

  if (file.size <= 0) {
    throw new Error("Berkas gambar kosong dan tidak dapat diunggah.");
  }

  const maxSizeMB = kind === "photo" ? 0.35 : 0.6;
  const maxBytes = kind === "photo" ? MAX_PHOTO_BYTES : MAX_PAYMENT_PROOF_BYTES;

  let compressed: File;
  try {
    // useWebWorker: false mencegah browser-image-compression memuat worker dari CDN eksternal.
    compressed = await imageCompression(file, {
      maxSizeMB,
      maxWidthOrHeight: 1600,
      useWebWorker: false,
    });
  } catch {
    throw new Error(
      "Gagal memproses gambar. Pastikan berkas berupa JPEG, PNG, atau WebP yang valid.",
    );
  }

  const outputMimeRaw = (compressed.type || "").trim().toLowerCase();
  const mime: AllowedImageMime = isAllowedImageMime(outputMimeRaw)
    ? outputMimeRaw
    : inputMime;

  const { dataBase64, sizeBytes } = await blobToBase64AndSize(compressed);

  if (sizeBytes <= 0 || dataBase64.length === 0) {
    throw new Error("Hasil kompresi gambar kosong dan tidak dapat diunggah.");
  }

  if (sizeBytes > maxBytes) {
    throw new Error(
      kind === "photo"
        ? "Ukuran foto setelah kompresi masih melebihi batas 1 MB. Gunakan foto lain."
        : "Ukuran bukti pembayaran setelah kompresi masih melebihi batas 2 MB. Gunakan gambar lain.",
    );
  }

  const fallbackName = kind === "photo" ? "foto.jpg" : "bukti-bayar.jpg";
  const filename =
    (compressed.name && compressed.name.trim()) ||
    (file.name && file.name.trim()) ||
    fallbackName;

  return {
    filename,
    mime,
    dataBase64,
    sizeBytes,
  };
}
