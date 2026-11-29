// @ts-expect-error -- @types/node tidak dipasang di apps-script; runtime Vitest memakai node
import { createHash, createHmac } from "node:crypto";
// @ts-expect-error -- @types/node tidak dipasang di apps-script; runtime Vitest memakai node
import { Buffer as NodeBuffer } from "node:buffer";
import { describe, expect, it } from "vitest";
import {
  base64UrlToBytes,
  bytesToBase64Url,
  bytesToHex,
  bytesToUtf8,
  hmacSha256,
  hmacSha256Base64Url,
  hmacSha256Hex,
  sha256,
  timingSafeEqual,
  utf8ToBytes,
} from "../src/core/crypto";

interface NodeDigestLike {
  update(data: string | Uint8Array, inputEncoding?: "utf8"): NodeDigestLike;
  digest(): Uint8Array;
  digest(encoding: "hex" | "base64url"): string;
}

const nodeCreateHash = createHash as (algorithm: string) => NodeDigestLike;
const nodeCreateHmac = createHmac as (
  algorithm: string,
  key: string | Uint8Array,
) => NodeDigestLike;
const nodeBufferFrom = NodeBuffer.from as (
  input: string | Uint8Array,
  encoding?: "utf8",
) => Uint8Array & { toString(encoding: "hex" | "base64url"): string };

describe("timingSafeEqual", () => {
  it("mengembalikan true untuk dua string identik", () => {
    expect(timingSafeEqual("rahasia-123", "rahasia-123")).toBe(true);
    expect(timingSafeEqual("", "")).toBe(true);
  });

  it("mengembalikan false untuk panjang berbeda atau isi berbeda", () => {
    expect(timingSafeEqual("rahasia-123", "rahasia-124")).toBe(false);
    expect(timingSafeEqual("rahasia", "rahasia-panjang")).toBe(false);
    expect(timingSafeEqual("abc", "")).toBe(false);
    expect(timingSafeEqual("", "abc")).toBe(false);
  });

  it("mendukung karakter unicode non-ASCII secara deterministik", () => {
    expect(timingSafeEqual("kunci-αβγ-🎁", "kunci-αβγ-🎁")).toBe(true);
    expect(timingSafeEqual("kunci-αβγ-🎁", "kunci-αβγ-🎂")).toBe(false);
  });
});

describe("utf8ToBytes & bytesToUtf8", () => {
  it("melakukan round-trip untuk string kosong, ASCII, multibyte UTF-8, dan emoji", () => {
    const samples = [
      "",
      "abc",
      "Selamat ulang tahun 🎉",
      "αβγ-日本語-🎁🎂",
      "a".repeat(128),
    ];

    for (const sample of samples) {
      const bytes = utf8ToBytes(sample);
      expect(Array.from(bytes)).toEqual(Array.from(nodeBufferFrom(sample, "utf8")));
      expect(bytesToUtf8(bytes)).toBe(sample);
    }
  });
});

describe("bytesToHex", () => {
  it("mengonversi byte menjadi hex huruf kecil dua digit per byte", () => {
    expect(bytesToHex(new Uint8Array([]))).toBe("");
    expect(bytesToHex(new Uint8Array([0x00, 0x0f, 0x10, 0xab, 0xff]))).toBe("000f10abff");
  });
});

describe("bytesToBase64Url & base64UrlToBytes", () => {
  it("melakukan round-trip untuk panjang byte 0, 1, 2, 3, dan payload besar", () => {
    const byteSamples = [
      new Uint8Array([]),
      new Uint8Array([0]),
      new Uint8Array([0xff]),
      new Uint8Array([0xfb, 0xff]),
      new Uint8Array([0x4d, 0x61, 0x6e]),
      new Uint8Array(utf8ToBytes("Selamat ulang tahun 🎉")),
    ];

    for (const bytes of byteSamples) {
      const encoded = bytesToBase64Url(bytes);
      expect(encoded).toBe(nodeBufferFrom(bytes).toString("base64url"));
      expect(encoded).not.toContain("=");
      expect(encoded).not.toContain("+");
      expect(encoded).not.toContain("/");

      const decoded = base64UrlToBytes(encoded);
      expect(decoded).not.toBeNull();
      expect(Array.from(decoded!)).toEqual(Array.from(bytes));
    }
  });

  it("mengembalikan null untuk input base64url yang rusak atau tidak valid", () => {
    const invalidInputs = [
      "a", // panjang % 4 === 1 tidak mungkin valid
      "abc=", // padding '=' tidak valid pada base64url tanpa padding
      "ab+d", // '+' bukan karakter base64url
      "ab/d", // '/' bukan karakter base64url
      "ab cd", // spasi tidak valid
      "ab!d", // karakter ilegal
    ];

    for (const bad of invalidInputs) {
      expect(base64UrlToBytes(bad)).toBeNull();
    }
  });
});

describe("sha256", () => {
  it("cocok byte-per-byte dengan node:crypto untuk string kosong, ASCII, UTF-8 + emoji, dan multi-blok", () => {
    const samples = [
      "",
      "abc",
      "Selamat ulang tahun 🎉",
      "x".repeat(55),
      "x".repeat(56),
      "x".repeat(64),
      "x".repeat(130),
    ];

    for (const sample of samples) {
      const input = utf8ToBytes(sample);
      const actual = sha256(input);
      const expected = nodeCreateHash("sha256").update(sample, "utf8").digest();
      const expectedHex = nodeCreateHash("sha256").update(sample, "utf8").digest("hex");

      expect(bytesToHex(actual)).toBe(expectedHex);
      expect(Array.from(actual)).toEqual(Array.from(expected));
    }
  });
});

describe("hmacSha256, hmacSha256Hex & hmacSha256Base64Url", () => {
  it("cocok byte-per-byte dengan node:crypto untuk berbagai pesan dan panjang key", () => {
    const cases: Array<{ secret: string; message: string }> = [
      { secret: "secret", message: "" },
      { secret: "", message: "abc" },
      { secret: "rahasia-saya", message: "abc" },
      { secret: "kunci-🎁", message: "Selamat ulang tahun 🎉" },
      { secret: "k".repeat(64), message: "tepat satu blok" },
      { secret: "k".repeat(90), message: "key lebih panjang dari 64 byte" },
      { secret: "k".repeat(90), message: "Selamat ulang tahun 🎉" },
    ];

    for (const { secret, message } of cases) {
      const secretBytes = nodeBufferFrom(secret, "utf8");
      const messageBytes = nodeBufferFrom(message, "utf8");
      const expectedDigest = nodeCreateHmac("sha256", secretBytes)
        .update(messageBytes)
        .digest();
      const expectedHex = nodeCreateHmac("sha256", secretBytes)
        .update(messageBytes)
        .digest("hex");
      const expectedBase64Url = nodeCreateHmac("sha256", secretBytes)
        .update(messageBytes)
        .digest("base64url");

      expect(Array.from(hmacSha256(secret, message))).toEqual(Array.from(expectedDigest));
      expect(hmacSha256Hex(secret, message)).toBe(expectedHex);
      expect(hmacSha256Base64Url(secret, message)).toBe(expectedBase64Url);
    }
  });
});
