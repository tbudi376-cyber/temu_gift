import { describe, expect, it } from "vitest";
import {
  generateOrderCode,
  generatePublicId,
  generateRandomToken,
  isValidOrderCode,
  isValidPublicId,
  ORDER_CODE_ALPHABET,
  PUBLIC_ID_ALPHABET,
  type RandomBytesFn,
} from "../src/core/codes";

function createSequenceRandomBytes(batches: Uint8Array[]): RandomBytesFn {
  let index = 0;
  return () => {
    const batch = batches[index];
    index += 1;
    if (!batch) {
      throw new Error("Kehabisan batch mock randomBytes");
    }
    return batch;
  };
}

describe("ORDER_CODE_ALPHABET & PUBLIC_ID_ALPHABET", () => {
  it("memiliki tepat 31 karakter unik tanpa karakter ambigu 0, O, 1, I, L", () => {
    expect(ORDER_CODE_ALPHABET).toBe("23456789ABCDEFGHJKMNPQRSTUVWXYZ");
    expect(ORDER_CODE_ALPHABET).toHaveLength(31);
    expect(new Set(ORDER_CODE_ALPHABET).size).toBe(31);
    expect(ORDER_CODE_ALPHABET).not.toMatch(/[0O1IL]/);

    expect(PUBLIC_ID_ALPHABET).toBe("23456789abcdefghjkmnpqrstuvwxyz");
    expect(PUBLIC_ID_ALPHABET).toHaveLength(31);
    expect(new Set(PUBLIC_ID_ALPHABET).size).toBe(31);
    expect(PUBLIC_ID_ALPHABET).not.toMatch(/[0o1il]/);
  });
});

describe("generateOrderCode", () => {
  it("menghasilkan format ^TW-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$ tanpa karakter ambigu", () => {
    let cursor = 0;
    const cyclingRandom: RandomBytesFn = (length) => {
      const out = new Uint8Array(length);
      for (let i = 0; i < length; i += 1) {
        out[i] = cursor % 248;
        cursor += 1;
      }
      return out;
    };

    for (let i = 0; i < 40; i += 1) {
      const code = generateOrderCode(cyclingRandom);
      expect(code).toMatch(/^TW-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/);
      expect(code.slice(3)).not.toMatch(/[0O1IL]/);
      expect(isValidOrderCode(code)).toBe(true);
    }
  });

  it("melakukan unbiased rejection sampling: melewati byte >= 248 dan menerima 247", () => {
    const mockAllRejectedFirst = createSequenceRandomBytes([
      new Uint8Array([248, 249, 250, 251, 252, 253, 254, 255]),
      new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]),
    ]);
    expect(generateOrderCode(mockAllRejectedFirst)).toBe("TW-23456789");

    const mockMixedBatches = createSequenceRandomBytes([
      new Uint8Array([248, 247, 255, 0, 250, 30, 31, 62]),
      new Uint8Array([248, 93, 124, 155]),
    ]);
    // 247 % 31 = 30 ('Z'), 0 -> '2', 30 -> 'Z', 31 % 31 = 0 -> '2',
    // 62 % 31 = 0 -> '2', 93 % 31 = 0 -> '2', 124 % 31 = 0 -> '2', 155 % 31 = 0 -> '2'
    expect(generateOrderCode(mockMixedBatches)).toBe("TW-Z2Z22222");
  });

  it("menghasilkan distribusi seragam di seluruh ruang byte 0..247 tanpa bias modulo", () => {
    const counts = new Map<string, number>();
    for (const ch of ORDER_CODE_ALPHABET) {
      counts.set(ch, 0);
    }

    const allBytes = new Uint8Array(256);
    for (let b = 0; b < 256; b += 1) {
      allBytes[b] = 255 - b;
    }

    // Urutan 255..0 memastikan 8 byte >= 248 (255..248) dikonsumsi dan ditolak,
    // lalu 248 byte valid (247..0) menghasilkan tepat 31 kode (31 * 8 = 248 karakter)
    let offset = 0;
    const feedAllBytes: RandomBytesFn = (length) => {
      const slice = allBytes.slice(offset, offset + length);
      offset += length;
      return slice;
    };

    for (let i = 0; i < 31; i += 1) {
      const code = generateOrderCode(feedAllBytes);
      for (const ch of code.slice(3)) {
        counts.set(ch, (counts.get(ch) ?? 0) + 1);
      }
    }

    expect(offset).toBe(256);
    for (const ch of ORDER_CODE_ALPHABET) {
      expect(counts.get(ch)).toBe(8);
    }
  });

  it("melempar error bila randomBytes mengembalikan output kosong, rusak, atau selalu ditolak", () => {
    expect(() => generateOrderCode(() => new Uint8Array(0))).toThrow();
    expect(() =>
      generateOrderCode(() => null as unknown as Uint8Array),
    ).toThrow();
    expect(() =>
      generateOrderCode((len) => new Uint8Array(len).fill(255)),
    ).toThrow();
  });
});

describe("generatePublicId", () => {
  it("menghasilkan 12 karakter huruf kecil aman secara bawaan dan mendukung panjang kustom", () => {
    const deterministic: RandomBytesFn = (len) =>
      Uint8Array.from({ length: len }, (_, i) => i);

    const pid = generatePublicId(deterministic);
    expect(pid).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{12}$/);
    expect(isValidPublicId(pid)).toBe(true);

    const pid16 = generatePublicId(deterministic, 16);
    expect(pid16).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{16}$/);
  });

  it("melewati byte >= 248 saat menghasilkan public_id", () => {
    const mock = createSequenceRandomBytes([
      new Uint8Array([248, 255, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
      new Uint8Array([10, 11]),
    ]);
    const pid = generatePublicId(mock);
    expect(pid).toBe("23456789abcd");
    expect(pid).toHaveLength(12);
  });

  it("menolak panjang tidak valid dan output randomBytes rusak", () => {
    const okRandom: RandomBytesFn = (len) => new Uint8Array(len);
    expect(() => generatePublicId(okRandom, 0)).toThrow();
    expect(() => generatePublicId(okRandom, -4)).toThrow();
    expect(() => generatePublicId(okRandom, 1.5)).toThrow();
    expect(() => generatePublicId(() => new Uint8Array(0))).toThrow();
  });
});

describe("generateRandomToken", () => {
  it("menghasilkan string base64url 43 karakter untuk bawaan 32 byte", () => {
    const token = generateRandomToken(
      (len) => Uint8Array.from({ length: len }, (_, i) => i),
    );
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token).not.toContain("=");
    expect(token).not.toContain("+");
    expect(token).not.toContain("/");
  });

  it("menggunakan encoding base64url tanpa padding untuk panjang kustom", () => {
    expect(generateRandomToken(() => new Uint8Array([0, 1, 2]), 3)).toBe(
      "AAEC",
    );
    expect(
      generateRandomToken((len) => new Uint8Array(len).fill(0xff), 16),
    ).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("melempar error bila byteLength tidak valid atau randomBytes mengembalikan byte kurang", () => {
    expect(() =>
      generateRandomToken((len) => new Uint8Array(len), 0),
    ).toThrow();
    expect(() =>
      generateRandomToken((len) => new Uint8Array(len), -1),
    ).toThrow();
    expect(() => generateRandomToken(() => new Uint8Array(4), 32)).toThrow();
    expect(() =>
      generateRandomToken(() => undefined as unknown as Uint8Array, 16),
    ).toThrow();
  });
});

describe("isValidOrderCode & isValidPublicId", () => {
  it("memvalidasi format order_code dengan ketat", () => {
    expect(isValidOrderCode("TW-23456789")).toBe(true);
    expect(isValidOrderCode("TW-ABCDEFGH")).toBe(true);
    expect(isValidOrderCode("TW-ZZZZZZZZ")).toBe(true);

    expect(isValidOrderCode("TW-0BCDEFGH")).toBe(false);
    expect(isValidOrderCode("TW-OBCDEFGH")).toBe(false);
    expect(isValidOrderCode("TW-1BCDEFGH")).toBe(false);
    expect(isValidOrderCode("TW-IBCDEFGH")).toBe(false);
    expect(isValidOrderCode("TW-LBCDEFGH")).toBe(false);
    expect(isValidOrderCode("tw-23456789")).toBe(false);
    expect(isValidOrderCode("TW-2345678")).toBe(false);
    expect(isValidOrderCode("TW-23456789A")).toBe(false);
    expect(isValidOrderCode("23456789")).toBe(false);
    expect(isValidOrderCode(" TW-23456789")).toBe(false);
    expect(isValidOrderCode("")).toBe(false);
  });

  it("memvalidasi format public_id dengan ketat", () => {
    expect(isValidPublicId("23456789abcd")).toBe(true);
    expect(isValidPublicId("abcdefghjkmz")).toBe(true);

    expect(isValidPublicId("23456789abc0")).toBe(false);
    expect(isValidPublicId("23456789abco")).toBe(false);
    expect(isValidPublicId("23456789abc1")).toBe(false);
    expect(isValidPublicId("23456789abci")).toBe(false);
    expect(isValidPublicId("23456789abcl")).toBe(false);
    expect(isValidPublicId("23456789ABCD")).toBe(false);
    expect(isValidPublicId("23456789abc")).toBe(false);
    expect(isValidPublicId("23456789abcde")).toBe(false);
    expect(isValidPublicId("TW-23456789a")).toBe(false);
    expect(isValidPublicId("")).toBe(false);
  });
});
