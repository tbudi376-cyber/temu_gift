import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIMES,
  decodeStandardBase64,
  detectImageMimeFromBytes,
  getMaxPhotosForTemplate,
  MAX_PAYMENT_PROOF_BYTES,
  MAX_PHOTO_BYTES,
  validateUploadedImage,
} from "../src/core/media";

const B64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function encodeStandardBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;

    out += B64_ALPHABET[(b0 >> 2) & 0x3f];
    out += B64_ALPHABET[((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0f)];
    out += hasB1 ? B64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 >> 6) & 0x03)] : "=";
    out += hasB2 ? B64_ALPHABET[b2 & 0x3f] : "=";
  }
  return out;
}

function asciiBytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    out[i] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

const VALID_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const VALID_WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, // RIFF
  0x24, 0x00, 0x00, 0x00, // size
  0x57, 0x45, 0x42, 0x50, // WEBP
  0x56, 0x50, 0x38, 0x20, // VP8
]);

describe("konstanta media", () => {
  it("menetapkan whitelist MIME gambar dan batas ukuran unggahan", () => {
    expect(ALLOWED_IMAGE_MIMES).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(MAX_PHOTO_BYTES).toBe(1_048_576);
    expect(MAX_PAYMENT_PROOF_BYTES).toBe(2_097_152);
  });
});

describe("detectImageMimeFromBytes", () => {
  it("mengenali magic bytes JPEG, PNG, dan WebP yang valid", () => {
    expect(detectImageMimeFromBytes(VALID_JPEG_BYTES)).toBe("image/jpeg");
    expect(detectImageMimeFromBytes(VALID_PNG_BYTES)).toBe("image/png");
    expect(detectImageMimeFromBytes(VALID_WEBP_BYTES)).toBe("image/webp");
  });

  it("menolak magic bytes palsu (SVG, HTML, GIF, PDF)", () => {
    expect(
      detectImageMimeFromBytes(asciiBytes("<svg xmlns='http://www.w3.org/2000/svg'></svg>")),
    ).toBeNull();
    expect(
      detectImageMimeFromBytes(asciiBytes("<html><body>xss</body></html>")),
    ).toBeNull();
    expect(
      detectImageMimeFromBytes(asciiBytes("GIF89a\x01\x00\x01\x00")),
    ).toBeNull();
    expect(
      detectImageMimeFromBytes(asciiBytes("%PDF-1.7\n")),
    ).toBeNull();
  });

  it("menolak buffer kosong dan buffer terpotong", () => {
    expect(detectImageMimeFromBytes(new Uint8Array([]))).toBeNull();
    expect(detectImageMimeFromBytes(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(
      detectImageMimeFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a])),
    ).toBeNull();
    expect(
      detectImageMimeFromBytes(
        new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42]),
      ),
    ).toBeNull();
    expect(
      detectImageMimeFromBytes(asciiBytes("RIFF1234AVI ")),
    ).toBeNull();
  });
});

describe("decodeStandardBase64", () => {
  it("mendekode base64 standar valid termasuk dengan whitespace dan padding", () => {
    const samples = [
      new Uint8Array([1]),
      new Uint8Array([1, 2]),
      new Uint8Array([1, 2, 3]),
      VALID_JPEG_BYTES,
      VALID_PNG_BYTES,
      VALID_WEBP_BYTES,
    ];

    for (const sample of samples) {
      const encoded = encodeStandardBase64(sample);
      const withWhitespace = `  ${encoded.slice(0, 4)}\n${encoded.slice(4)}  `;
      const result = decodeStandardBase64(withWhitespace, 1024);
      expect(result).toEqual({ ok: true, bytes: sample });
    }
  });

  it("menolak string kosong, karakter ilegal, panjang tak kelipatan 4, dan padding salah", () => {
    const invalidInputs = [
      "",
      "   \n\t ",
      "AAA",
      "AA",
      "A",
      "AA==",
      "A===",
      "====",
      "AA=A",
      "=AAA",
      "A==A",
      "SGVs-G8=",
      "SGVs_G8=",
      "SGVs!G8=",
      "data:image/png;base64,AAAA",
    ];
    // Note: "AA==" is 1 byte (0x00), so test it separately and exclude from invalidInputs
    const actuallyInvalid = invalidInputs.filter((v) => v !== "AA==");

    for (const raw of actuallyInvalid) {
      const result = decodeStandardBase64(raw, 1024);
      expect(result.ok, `Seharusnya menolak "${raw}"`).toBe(false);
    }

    expect(decodeStandardBase64("AA==", 1024)).toEqual({
      ok: true,
      bytes: new Uint8Array([0]),
    });
  });

  it("menolak ukuran melebihi maxBytes tepat pada batas maupun jauh di atas batas", () => {
    const fourBytesB64 = encodeStandardBase64(new Uint8Array([1, 2, 3, 4]));
    expect(decodeStandardBase64(fourBytesB64, 4)).toEqual({
      ok: true,
      bytes: new Uint8Array([1, 2, 3, 4]),
    });

    const fiveBytesB64 = encodeStandardBase64(new Uint8Array([1, 2, 3, 4, 5]));
    expect(decodeStandardBase64(fiveBytesB64, 4).ok).toBe(false);

    const oversized = "AAAA".repeat(500);
    expect(decodeStandardBase64(oversized, 100).ok).toBe(false);
  });
});

describe("getMaxPhotosForTemplate", () => {
  it("mengembalikan kuota foto sesuai spesifikasi template", () => {
    expect(getMaxPhotosForTemplate("birthday-story")).toBe(12);
    expect(getMaxPhotosForTemplate("anniversary")).toBe(12);
    expect(getMaxPhotosForTemplate("greeting-lite")).toBe(4);
  });
});

describe("validateUploadedImage", () => {
  it("menerima JPEG, PNG, dan WebP valid baik base64 polos maupun data URI", () => {
    const cases = [
      {
        mime: "image/jpeg",
        bytes: VALID_JPEG_BYTES,
        filename: "foto-ulang-tahun.jpeg",
        expectedExt: ".jpg",
      },
      {
        mime: "image/png",
        bytes: VALID_PNG_BYTES,
        filename: "bukti.PNG",
        expectedExt: ".png",
      },
      {
        mime: "image/webp",
        bytes: VALID_WEBP_BYTES,
        filename: "kenangan.webp",
        expectedExt: ".webp",
      },
    ] as const;

    for (const item of cases) {
      const plainB64 = encodeStandardBase64(item.bytes);
      const plainRes = validateUploadedImage({
        filename: item.filename,
        mime: item.mime,
        dataBase64: plainB64,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      });
      expect(plainRes.ok).toBe(true);
      if (plainRes.ok) {
        expect(plainRes.mime).toBe(item.mime);
        expect(plainRes.sizeBytes).toBe(item.bytes.length);
        expect(plainRes.bytes).toEqual(item.bytes);
        expect(plainRes.safeFilename.endsWith(item.expectedExt)).toBe(true);
      }

      const dataUriRes = validateUploadedImage({
        filename: item.filename,
        mime: item.mime,
        dataBase64: `data:${item.mime};base64,${plainB64}`,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      });
      expect(dataUriRes.ok).toBe(true);
      if (dataUriRes.ok) {
        expect(dataUriRes.mime).toBe(item.mime);
        expect(dataUriRes.bytes).toEqual(item.bytes);
      }
    }
  });

  it("menolak MIME mismatch antara deklarasi, data URI, dan magic bytes", () => {
    const pngB64 = encodeStandardBase64(VALID_PNG_BYTES);
    const svgB64 = encodeStandardBase64(
      asciiBytes("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"),
    );
    const htmlB64 = encodeStandardBase64(asciiBytes("<html><script>alert(1)</script></html>"));

    expect(
      validateUploadedImage({
        filename: "palsu.jpg",
        mime: "image/jpeg",
        dataBase64: pngB64,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedImage({
        filename: "palsu.jpg",
        mime: "image/jpeg",
        dataBase64: `data:image/png;base64,${pngB64}`,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedImage({
        filename: "xss.jpg",
        mime: "image/jpeg",
        dataBase64: svgB64,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedImage({
        filename: "xss.png",
        mime: "image/png",
        dataBase64: htmlB64,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);
  });

  it("menolak MIME di luar whitelist dan data URI tidak valid", () => {
    const pngB64 = encodeStandardBase64(VALID_PNG_BYTES);

    for (const badMime of [
      "image/svg+xml",
      "image/gif",
      "application/pdf",
      "image/jpg",
      "",
      undefined,
    ]) {
      expect(
        validateUploadedImage({
          filename: "file.bin",
          mime: badMime,
          dataBase64: pngB64,
          maxBytes: MAX_PHOTO_BYTES,
          fallbackPrefix: "photo",
        }).ok,
      ).toBe(false);
    }

    expect(
      validateUploadedImage({
        filename: "svg.png",
        mime: "image/png",
        dataBase64: `data:image/svg+xml;base64,${pngB64}`,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedImage({
        filename: "malformed.png",
        mime: "image/png",
        dataBase64: `data:image/png,${pngB64}`,
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);
  });

  it("menolak payload melebihi maxBytes dan base64 rusak", () => {
    const oversizedJpeg = new Uint8Array(64);
    oversizedJpeg.set(VALID_JPEG_BYTES, 0);
    const oversizedB64 = encodeStandardBase64(oversizedJpeg);

    expect(
      validateUploadedImage({
        filename: "besar.jpg",
        mime: "image/jpeg",
        dataBase64: oversizedB64,
        maxBytes: 32,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);

    expect(
      validateUploadedImage({
        filename: "rusak.jpg",
        mime: "image/jpeg",
        dataBase64: "not-valid-base64!!!",
        maxBytes: MAX_PHOTO_BYTES,
        fallbackPrefix: "photo",
      }).ok,
    ).toBe(false);
  });

  it("menyanitasi filename dari path traversal dan memaksa ekstensi sesuai detectedMime", () => {
    const jpegB64 = encodeStandardBase64(VALID_JPEG_BYTES);
    const pngB64 = encodeStandardBase64(VALID_PNG_BYTES);
    const webpB64 = encodeStandardBase64(VALID_WEBP_BYTES);

    const traversal = validateUploadedImage({
      filename: "../../evil.png",
      mime: "image/jpeg",
      dataBase64: jpegB64,
      maxBytes: MAX_PHOTO_BYTES,
      fallbackPrefix: "photo",
    });
    expect(traversal.ok).toBe(true);
    if (traversal.ok) {
      expect(traversal.safeFilename).not.toContain("..");
      expect(traversal.safeFilename).not.toContain("/");
      expect(traversal.safeFilename).not.toContain("\\");
      expect(traversal.safeFilename).toBe("evil.jpg");
    }

    const windowsPath = validateUploadedImage({
      filename: "C:\\Users\\attacker\\..\\secret photo!!.jpg",
      mime: "image/png",
      dataBase64: pngB64,
      maxBytes: MAX_PAYMENT_PROOF_BYTES,
      fallbackPrefix: "bukti-bayar",
    });
    expect(windowsPath.ok).toBe(true);
    if (windowsPath.ok) {
      expect(windowsPath.safeFilename).not.toContain("\\");
      expect(windowsPath.safeFilename).not.toContain(":");
      expect(windowsPath.safeFilename).not.toContain("..");
      expect(windowsPath.safeFilename.endsWith(".png")).toBe(true);
    }

    const fallbackName = validateUploadedImage({
      filename: "../../",
      mime: "image/webp",
      dataBase64: webpB64,
      maxBytes: MAX_PAYMENT_PROOF_BYTES,
      fallbackPrefix: "bukti-bayar",
    });
    expect(fallbackName.ok).toBe(true);
    if (fallbackName.ok) {
      expect(fallbackName.safeFilename).toBe("bukti-bayar.webp");
    }

    const missingName = validateUploadedImage({
      filename: undefined,
      mime: "image/jpeg",
      dataBase64: jpegB64,
      maxBytes: MAX_PHOTO_BYTES,
      fallbackPrefix: "photo",
    });
    expect(missingName.ok).toBe(true);
    if (missingName.ok) {
      expect(missingName.safeFilename).toBe("photo.jpg");
    }
  });
});
