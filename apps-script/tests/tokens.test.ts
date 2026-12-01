// @ts-expect-error -- @types/node tidak dipasang di apps-script; runtime Vitest memakai node
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  bytesToBase64Url,
  hmacSha256Base64Url,
  utf8ToBytes,
} from "../src/core/crypto";
import {
  assertValidAdminSecret,
  assertValidHmacSecret,
  buildAdminManageLink,
  buildAdminPreviewLink,
  buildDriveFileLink,
  createAdminSignature,
  createUnlockToken,
  hashGiftPassword,
  hashManageToken,
  MIN_ADMIN_SECRET_LENGTH,
  MIN_HMAC_SECRET_LENGTH,
  normalizeSiteBaseUrl,
  UNLOCK_TOKEN_TTL_MS,
  verifyAdminSignature,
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

describe("ADMIN_SECRET & tanda tangan admin (?a=)", () => {
  it("memiliki MIN_ADMIN_SECRET_LENGTH = 16 dan assertValidAdminSecret menolak secret kosong/pendek", () => {
    expect(MIN_ADMIN_SECRET_LENGTH).toBe(16);
    expect(() => assertValidAdminSecret("")).toThrow(/ADMIN_SECRET/);
    expect(() => assertValidAdminSecret("   ")).toThrow(/ADMIN_SECRET/);
    expect(() => assertValidAdminSecret("\t\n ")).toThrow(/ADMIN_SECRET/);
    expect(() => assertValidAdminSecret(" ".repeat(20))).toThrow(/ADMIN_SECRET/);
    expect(() => assertValidAdminSecret("a".repeat(15))).toThrow(/ADMIN_SECRET/);
    expect(() => assertValidAdminSecret("   pendek          ")).toThrow(/ADMIN_SECRET/);
    expect(() => assertValidAdminSecret("a".repeat(16))).not.toThrow();
    expect(() => assertValidAdminSecret(VALID_SECRET)).not.toThrow();
  });

  it("createAdminSignature bersifat deterministik, menormalkan huruf besar, dan berformat base64url bersih 43 karakter", () => {
    const sigUpper = createAdminSignature(VALID_SECRET, "TW-ABCD2345");
    const sigLower = createAdminSignature(VALID_SECRET, "  tw-abcd2345  ");

    expect(sigUpper).toBe(sigLower);
    expect(sigUpper).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sigUpper).toBe(hmacSha256Base64Url(VALID_SECRET, "TW-ABCD2345"));

    expect(createAdminSignature(VALID_SECRET, "TW-EFGH6789")).not.toBe(sigUpper);
    expect(createAdminSignature(OTHER_SECRET, "TW-ABCD2345")).not.toBe(sigUpper);

    expect(() => createAdminSignature("pendek", "TW-ABCD2345")).toThrow();
    expect(() => createAdminSignature(VALID_SECRET, "")).toThrow();
    expect(() => createAdminSignature(VALID_SECRET, "   ")).toThrow();
  });

  it("verifyAdminSignature menerima tanda tangan valid dan menolak mutasi, panjang salah, atau string > 256 karakter", () => {
    const sig = createAdminSignature(VALID_SECRET, "TW-ABCD2345");

    expect(verifyAdminSignature(VALID_SECRET, "TW-ABCD2345", sig)).toBe(true);
    expect(verifyAdminSignature(VALID_SECRET, "tw-abcd2345", sig)).toBe(true);
    expect(verifyAdminSignature(VALID_SECRET, "TW-ABCD2345", mutateOneChar(sig, 5))).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "TW-ABCD2345", sig.slice(0, -1))).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "TW-ABCD2345", `${sig}x`)).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "TW-ABCD2345", "")).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "TW-EFGH6789", sig)).toBe(false);
    expect(verifyAdminSignature(OTHER_SECRET, "TW-ABCD2345", sig)).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "", sig)).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "   ", sig)).toBe(false);
    expect(verifyAdminSignature(VALID_SECRET, "TW-ABCD2345", "a".repeat(257))).toBe(false);

    expect(() => verifyAdminSignature("pendek", "TW-ABCD2345", sig)).toThrow();
  });
});

describe("helper URL admin & Drive", () => {
  it("normalizeSiteBaseUrl hanya menerima http(s)://, memangkas spasi & trailing slash, serta menolak skema berbahaya", () => {
    expect(normalizeSiteBaseUrl("")).toBe("");
    expect(normalizeSiteBaseUrl("   ")).toBe("");
    expect(normalizeSiteBaseUrl("https://gift.example.com/")).toBe("https://gift.example.com");
    expect(normalizeSiteBaseUrl("  https://gift.example.com///  ")).toBe("https://gift.example.com");
    expect(normalizeSiteBaseUrl("HTTP://localhost:3000/")).toBe("HTTP://localhost:3000");
    expect(normalizeSiteBaseUrl("https://gift.example.com/subpath/")).toBe(
      "https://gift.example.com/subpath",
    );

    expect(normalizeSiteBaseUrl("javascript:alert(1)")).toBe("");
    expect(normalizeSiteBaseUrl("JAVASCRIPT:alert(1)")).toBe("");
    expect(normalizeSiteBaseUrl("data:text/html,<script>alert(1)</script>")).toBe("");
    expect(normalizeSiteBaseUrl("ftp://files.example.com")).toBe("");
    expect(normalizeSiteBaseUrl("file:///etc/passwd")).toBe("");
    expect(normalizeSiteBaseUrl("/preview/TW-ABCD2345")).toBe("");
    expect(normalizeSiteBaseUrl("gift.example.com")).toBe("");
    expect(normalizeSiteBaseUrl("https://")).toBe("");
    expect(normalizeSiteBaseUrl("https://gift.example.com?a=1")).toBe("");
    expect(normalizeSiteBaseUrl("https://gift.example.com#hash")).toBe("");
  });

  it("buildAdminPreviewLink & buildAdminManageLink membangun path relatif aman atau full URL http(s)", () => {
    const sig = createAdminSignature(VALID_SECRET, "TW-ABCD2345");

    expect(buildAdminPreviewLink("", "tw-abcd2345", sig)).toBe(
      `/preview/TW-ABCD2345?a=${sig}`,
    );
    expect(buildAdminManageLink("", "tw-abcd2345", sig)).toBe(
      `/kelola/TW-ABCD2345?a=${sig}`,
    );

    expect(buildAdminPreviewLink("https://gift.example.com/", "TW-ABCD2345", sig)).toBe(
      `https://gift.example.com/preview/TW-ABCD2345?a=${sig}`,
    );
    expect(buildAdminManageLink("https://gift.example.com/", "TW-ABCD2345", sig)).toBe(
      `https://gift.example.com/kelola/TW-ABCD2345?a=${sig}`,
    );

    // Fallback aman jika siteBaseUrl memakai skema berbahaya
    expect(buildAdminPreviewLink("javascript:alert(1)", "TW-ABCD2345", sig)).toBe(
      `/preview/TW-ABCD2345?a=${sig}`,
    );
    expect(buildAdminManageLink("data:text/html,xss", "TW-ABCD2345", sig)).toBe(
      `/kelola/TW-ABCD2345?a=${sig}`,
    );
    expect(buildAdminPreviewLink("ftp://files.example.com", "TW-ABCD2345", sig)).toBe(
      `/preview/TW-ABCD2345?a=${sig}`,
    );
  });

  it("buildDriveFileLink mengembalikan URL Drive view atau string kosong bila ID kosong", () => {
    expect(buildDriveFileLink("drv_123")).toBe("https://drive.google.com/file/d/drv_123/view");
    expect(buildDriveFileLink("  drv_123  ")).toBe("https://drive.google.com/file/d/drv_123/view");
    expect(buildDriveFileLink("")).toBe("");
    expect(buildDriveFileLink("   ")).toBe("");
  });
});
