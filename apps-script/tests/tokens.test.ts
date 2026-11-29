// @ts-expect-error -- @types/node tidak dipasang di apps-script; runtime Vitest memakai node
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  bytesToBase64Url,
  hmacSha256Base64Url,
  utf8ToBytes,
} from "../src/core/crypto";
import {
  assertValidHmacSecret,
  createUnlockToken,
  hashGiftPassword,
  hashManageToken,
  MIN_HMAC_SECRET_LENGTH,
  UNLOCK_TOKEN_TTL_MS,
  verifyGiftPassword,
  verifyManageToken,
  verifyUnlockToken,
} from "../src/core/tokens";

interface NodeHmacLike {
  update(data: string, inputEncoding: "utf8"): NodeHmacLike;
  digest(encoding: "hex"): string;
}

const nodeCreateHmac = createHmac as (
  algorithm: string,
  key: string,
) => NodeHmacLike;

const VALID_SECRET = "rahasia-hmac-yang-cukup-panjang-32";
const OTHER_SECRET = "rahasia-lain-yang-juga-valid-123";

function mutateOneChar(value: string, index = 0): string {
  const ch = value[index];
  const replacement = ch === "a" ? "b" : "a";
  return value.slice(0, index) + replacement + value.slice(index + 1);
}

describe("konstanta & assertValidHmacSecret", () => {
  it("memiliki konstanta TTL 12 jam dan panjang minimum secret 16", () => {
    expect(UNLOCK_TOKEN_TTL_MS).toBe(12 * 60 * 60 * 1000);
    expect(MIN_HMAC_SECRET_LENGTH).toBe(16);
  });

  it("menolak secret kosong, spasi saja, atau kurang dari 16 karakter", () => {
    expect(() => assertValidHmacSecret("")).toThrow();
    expect(() => assertValidHmacSecret("   ")).toThrow();
    expect(() => assertValidHmacSecret("\t\n ")).toThrow();
    expect(() => assertValidHmacSecret(" ".repeat(20))).toThrow();
    expect(() => assertValidHmacSecret("a".repeat(15))).toThrow();
  });

  it("menolak secret yang panjang totalnya >= 16 tetapi setelah trim() < 16 karakter", () => {
    expect(() => assertValidHmacSecret("   pendek          ")).toThrow();
  });

  it("menerima secret valid dengan panjang minimal 16 karakter", () => {
    expect(() => assertValidHmacSecret("a".repeat(16))).not.toThrow();
    expect(() => assertValidHmacSecret(VALID_SECRET)).not.toThrow();
  });
});

describe("hashManageToken & verifyManageToken", () => {
  it("menghasilkan hash HMAC-SHA256 hex yang cocok dengan node:crypto", () => {
    const rawToken = "manage-token-acak-yang-panjang";
    const expected = nodeCreateHmac("sha256", VALID_SECRET)
      .update(rawToken, "utf8")
      .digest("hex");

    expect(hashManageToken(VALID_SECRET, rawToken)).toBe(expected);
  });

  it("lulus verifikasi untuk token benar dan gagal untuk token/secret/hash salah", () => {
    const rawToken = "manage-token-acak-yang-panjang";
    const hash = hashManageToken(VALID_SECRET, rawToken);

    expect(verifyManageToken(VALID_SECRET, rawToken, hash)).toBe(true);
    expect(verifyManageToken(VALID_SECRET, "token-salah", hash)).toBe(false);
    expect(verifyManageToken(OTHER_SECRET, rawToken, hash)).toBe(false);
    expect(verifyManageToken(VALID_SECRET, rawToken, mutateOneChar(hash, 4))).toBe(false);
    expect(verifyManageToken(VALID_SECRET, "", hash)).toBe(false);
    expect(verifyManageToken(VALID_SECRET, rawToken, "")).toBe(false);
  });

  it("melempar error bila secret tidak valid atau rawToken kosong saat hashing", () => {
    expect(() => hashManageToken("pendek", "token")).toThrow();
    expect(() => hashManageToken(VALID_SECRET, "")).toThrow();
    expect(() => verifyManageToken("pendek", "token", "abc")).toThrow();
  });
});

describe("createUnlockToken & verifyUnlockToken", () => {
  it("membuat token <base64url(payload)>.<hmac> dengan exp = nowMs + 12 jam", () => {
    const nowMs = 1_700_000_000_000;
    const pid = "abcd2345efgh";
    const { token, expiresAt } = createUnlockToken(VALID_SECRET, pid, nowMs);

    expect(expiresAt).toBe(nowMs + 12 * 60 * 60 * 1000);

    const parts = token.split(".");
    expect(parts).toHaveLength(2);
    expect(parts[0].length).toBeGreaterThan(0);
    expect(parts[1].length).toBeGreaterThan(0);

    const expectedPayloadB64 = bytesToBase64Url(
      utf8ToBytes(JSON.stringify({ pid, exp: expiresAt })),
    );
    expect(parts[0]).toBe(expectedPayloadB64);
  });

  it("mendukung ttlMs kustom dan menolak secret/pid tidak valid", () => {
    const nowMs = 1_700_000_000_000;
    const { expiresAt } = createUnlockToken(VALID_SECRET, "pid123456789", nowMs, 5_000);
    expect(expiresAt).toBe(nowMs + 5_000);

    expect(() => createUnlockToken("", "pid123456789", nowMs)).toThrow();
    expect(() => createUnlockToken(VALID_SECRET, "", nowMs)).toThrow();
    expect(() => createUnlockToken(VALID_SECRET, "   ", nowMs)).toThrow();
  });

  it("lulus verifikasi pada nowMs dan tepat pada batas exp, lalu EXPIRED pada exp + 1", () => {
    const nowMs = 1_700_000_000_000;
    const pid = "abcd2345efgh";
    const { token, expiresAt } = createUnlockToken(VALID_SECRET, pid, nowMs);

    expect(verifyUnlockToken(VALID_SECRET, token, pid, nowMs)).toEqual({
      valid: true,
      payload: { pid, exp: expiresAt },
    });

    expect(verifyUnlockToken(VALID_SECRET, token, pid, expiresAt)).toEqual({
      valid: true,
      payload: { pid, exp: expiresAt },
    });

    expect(verifyUnlockToken(VALID_SECRET, token, pid, expiresAt + 1)).toEqual({
      valid: false,
      reason: "EXPIRED",
    });
  });

  it("mengembalikan PID_MISMATCH untuk pid lain", () => {
    const nowMs = 1_700_000_000_000;
    const { token } = createUnlockToken(VALID_SECRET, "pid-asli-001", nowMs);

    expect(verifyUnlockToken(VALID_SECRET, token, "pid-lain-002", nowMs)).toEqual({
      valid: false,
      reason: "PID_MISMATCH",
    });
  });

  it("mengembalikan INVALID_SIGNATURE bila payload/tanda tangan diubah 1 karakter atau secret berbeda", () => {
    const nowMs = 1_700_000_000_000;
    const pid = "abcd2345efgh";
    const { token, expiresAt } = createUnlockToken(VALID_SECRET, pid, nowMs);
    const [payloadPart, sigPart] = token.split(".");

    const tamperedPayloadToken = `${mutateOneChar(payloadPart, 2)}.${sigPart}`;
    const tamperedSigToken = `${payloadPart}.${mutateOneChar(sigPart, 2)}`;

    expect(verifyUnlockToken(VALID_SECRET, tamperedPayloadToken, pid, nowMs)).toEqual({
      valid: false,
      reason: "INVALID_SIGNATURE",
    });
    expect(verifyUnlockToken(VALID_SECRET, tamperedSigToken, pid, nowMs)).toEqual({
      valid: false,
      reason: "INVALID_SIGNATURE",
    });
    expect(verifyUnlockToken(OTHER_SECRET, token, pid, nowMs)).toEqual({
      valid: false,
      reason: "INVALID_SIGNATURE",
    });
    // Pastikan signature dicek sebelum pid/expiry sehingga token palsu tidak membocorkan info
    expect(verifyUnlockToken(OTHER_SECRET, token, "pid-berbeda", expiresAt + 9999)).toEqual({
      valid: false,
      reason: "INVALID_SIGNATURE",
    });
  });

  it("mengembalikan MALFORMED bila format tanpa titik, bagian kosong, atau payload JSON rusak", () => {
    const nowMs = 1_700_000_000_000;
    const pid = "abcd2345efgh";

    for (const badFormat of ["", "tanpa-titik", ".hanya-sig", "hanya-payload.", "a.b.c"]) {
      expect(verifyUnlockToken(VALID_SECRET, badFormat, pid, nowMs)).toEqual({
        valid: false,
        reason: "MALFORMED",
      });
    }

    const brokenJsonPart = bytesToBase64Url(utf8ToBytes("{rusak"));
    const brokenJsonToken = `${brokenJsonPart}.${hmacSha256Base64Url(VALID_SECRET, brokenJsonPart)}`;
    expect(verifyUnlockToken(VALID_SECRET, brokenJsonToken, pid, nowMs)).toEqual({
      valid: false,
      reason: "MALFORMED",
    });

    const invalidShapePart = bytesToBase64Url(utf8ToBytes(JSON.stringify({ pid: "", exp: "bukan-angka" })));
    const invalidShapeToken = `${invalidShapePart}.${hmacSha256Base64Url(VALID_SECRET, invalidShapePart)}`;
    expect(verifyUnlockToken(VALID_SECRET, invalidShapeToken, pid, nowMs)).toEqual({
      valid: false,
      reason: "MALFORMED",
    });

    const nonB64Part = "ab+d";
    const nonB64Token = `${nonB64Part}.${hmacSha256Base64Url(VALID_SECRET, nonB64Part)}`;
    expect(verifyUnlockToken(VALID_SECRET, nonB64Token, pid, nowMs)).toEqual({
      valid: false,
      reason: "MALFORMED",
    });

    const { token } = createUnlockToken(VALID_SECRET, pid, nowMs);
    expect(verifyUnlockToken(VALID_SECRET, token, "", nowMs)).toEqual({
      valid: false,
      reason: "MALFORMED",
    });
  });

  it("melempar error pada verifyUnlockToken bila secret tidak valid", () => {
    expect(() => verifyUnlockToken("pendek", "a.b", "pid", 1_700_000_000_000)).toThrow();
  });
});

describe("hashGiftPassword & verifyGiftPassword", () => {
  it("identik dengan rumus HMAC-SHA256(secret, salt + password)", () => {
    const salt = "garam-unik-123";
    const password = "kata-sandi-hadiah";
    const expected = nodeCreateHmac("sha256", VALID_SECRET)
      .update(salt + password, "utf8")
      .digest("hex");

    expect(hashGiftPassword(VALID_SECRET, salt, password)).toBe(expected);
  });

  it("menghasilkan hash berbeda untuk password sama bila garam berbeda", () => {
    const hashA = hashGiftPassword(VALID_SECRET, "garam-A", "sandi-sama");
    const hashB = hashGiftPassword(VALID_SECRET, "garam-B", "sandi-sama");
    expect(hashA).not.toBe(hashB);
  });

  it("menolak secret tidak valid, garam kosong, atau password kosong pada hashGiftPassword", () => {
    expect(() => hashGiftPassword("pendek", "garam", "sandi")).toThrow();
    expect(() => hashGiftPassword(VALID_SECRET, "", "sandi")).toThrow();
    expect(() => hashGiftPassword(VALID_SECRET, "garam", "")).toThrow();
  });

  it("memverifikasi password benar dan menolak password salah, garam kosong, atau hash kosong", () => {
    const salt = "garam-unik-123";
    const password = "kata-sandi-hadiah";
    const hash = hashGiftPassword(VALID_SECRET, salt, password);

    expect(verifyGiftPassword(VALID_SECRET, salt, password, hash)).toBe(true);
    expect(verifyGiftPassword(VALID_SECRET, salt, "sandi-salah", hash)).toBe(false);
    expect(verifyGiftPassword(VALID_SECRET, "garam-salah", password, hash)).toBe(false);
    expect(verifyGiftPassword(OTHER_SECRET, salt, password, hash)).toBe(false);
    expect(verifyGiftPassword(VALID_SECRET, "", password, hash)).toBe(false);
    expect(verifyGiftPassword(VALID_SECRET, salt, "", hash)).toBe(false);
    expect(verifyGiftPassword(VALID_SECRET, salt, password, "")).toBe(false);
    expect(verifyGiftPassword(VALID_SECRET, salt, password, mutateOneChar(hash, 0))).toBe(false);
    expect(() => verifyGiftPassword("pendek", salt, password, hash)).toThrow();
  });
});
