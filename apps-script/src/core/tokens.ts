import {
  base64UrlToBytes,
  bytesToBase64Url,
  bytesToUtf8,
  hmacSha256Base64Url,
  hmacSha256Hex,
  timingSafeEqual,
  utf8ToBytes,
} from "./crypto";

export const UNLOCK_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
export const MIN_HMAC_SECRET_LENGTH = 16;

export type UnlockTokenPayload = {
  pid: string;
  exp: number;
};

export type VerifyUnlockTokenResult =
  | { valid: true; payload: UnlockTokenPayload }
  | {
      valid: false;
      reason: "MALFORMED" | "INVALID_SIGNATURE" | "EXPIRED" | "PID_MISMATCH";
    };

/**
 * Memastikan HMAC secret tersedia, bukan spasi saja, dan minimal 16 karakter.
 */
export function assertValidHmacSecret(secret: string): void {
  if (
    typeof secret !== "string" ||
    secret.trim().length === 0 ||
    secret.length < MIN_HMAC_SECRET_LENGTH
  ) {
    throw new Error(
      `HMAC_SECRET tidak valid: minimal ${MIN_HMAC_SECRET_LENGTH} karakter dan tidak boleh kosong.`,
    );
  }
}

export function hashManageToken(secret: string, rawToken: string): string {
  assertValidHmacSecret(secret);
  if (typeof rawToken !== "string" || rawToken.length === 0) {
    throw new Error("Token manage tidak boleh kosong.");
  }
  return hmacSha256Hex(secret, rawToken);
}

export function verifyManageToken(
  secret: string,
  rawToken: string,
  expectedHash: string,
): boolean {
  assertValidHmacSecret(secret);
  if (
    typeof rawToken !== "string" ||
    rawToken.length === 0 ||
    typeof expectedHash !== "string" ||
    expectedHash.length === 0
  ) {
    return false;
  }
  const actualHash = hmacSha256Hex(secret, rawToken);
  return timingSafeEqual(actualHash, expectedHash);
}

export function createUnlockToken(
  secret: string,
  pid: string,
  nowMs: number = Date.now(),
  ttlMs: number = UNLOCK_TOKEN_TTL_MS,
): { token: string; expiresAt: number } {
  assertValidHmacSecret(secret);
  if (typeof pid !== "string" || pid.trim().length === 0) {
    throw new Error("Public ID (pid) untuk unlockToken tidak boleh kosong.");
  }
  if (typeof nowMs !== "number" || !Number.isFinite(nowMs)) {
    throw new Error("nowMs harus berupa angka terbatas.");
  }
  if (typeof ttlMs !== "number" || !Number.isFinite(ttlMs) || ttlMs < 0) {
    throw new Error("ttlMs harus berupa angka tidak negatif yang terbatas.");
  }

  const expiresAt = nowMs + ttlMs;
  const payload: UnlockTokenPayload = { pid, exp: expiresAt };
  const payloadBase64Url = bytesToBase64Url(utf8ToBytes(JSON.stringify(payload)));
  const signature = hmacSha256Base64Url(secret, payloadBase64Url);

  return {
    token: `${payloadBase64Url}.${signature}`,
    expiresAt,
  };
}

function parseUnlockTokenPayload(payloadBase64Url: string): UnlockTokenPayload | null {
  const bytes = base64UrlToBytes(payloadBase64Url);
  if (bytes === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(bytesToUtf8(bytes));
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }

  const candidate = parsed as Record<string, unknown>;
  if (
    typeof candidate.pid !== "string" ||
    candidate.pid.trim().length === 0 ||
    typeof candidate.exp !== "number" ||
    !Number.isFinite(candidate.exp)
  ) {
    return null;
  }

  return { pid: candidate.pid, exp: candidate.exp };
}

export function verifyUnlockToken(
  secret: string,
  token: string,
  expectedPid: string,
  nowMs: number = Date.now(),
): VerifyUnlockTokenResult {
  assertValidHmacSecret(secret);
  if (typeof nowMs !== "number" || !Number.isFinite(nowMs)) {
    throw new Error("nowMs harus berupa angka terbatas.");
  }

  if (
    typeof expectedPid !== "string" ||
    expectedPid.trim().length === 0 ||
    typeof token !== "string"
  ) {
    return { valid: false, reason: "MALFORMED" };
  }

  const parts = token.split(".");
  if (parts.length !== 2 || parts[0].length === 0 || parts[1].length === 0) {
    return { valid: false, reason: "MALFORMED" };
  }

  const [payloadPart, sigPart] = parts;
  // Verifikasi tanda tangan sebelum membaca payload agar token palsu tidak membocorkan info pid/exp.
  const expectedSig = hmacSha256Base64Url(secret, payloadPart);
  if (!timingSafeEqual(expectedSig, sigPart)) {
    return { valid: false, reason: "INVALID_SIGNATURE" };
  }

  const payload = parseUnlockTokenPayload(payloadPart);
  if (payload === null) {
    return { valid: false, reason: "MALFORMED" };
  }

  if (!timingSafeEqual(payload.pid, expectedPid)) {
    return { valid: false, reason: "PID_MISMATCH" };
  }

  if (nowMs > payload.exp) {
    return { valid: false, reason: "EXPIRED" };
  }

  return { valid: true, payload };
}

export function hashGiftPassword(
  secret: string,
  salt: string,
  password: string,
): string {
  assertValidHmacSecret(secret);
  if (typeof salt !== "string" || salt.length === 0) {
    throw new Error("Salt password gift tidak boleh kosong.");
  }
  if (typeof password !== "string" || password.length === 0) {
    throw new Error("Password gift tidak boleh kosong.");
  }
  return hmacSha256Hex(secret, `${salt}${password}`);
}

export function verifyGiftPassword(
  secret: string,
  salt: string,
  password: string,
  expectedHash: string,
): boolean {
  assertValidHmacSecret(secret);
  if (
    typeof salt !== "string" ||
    salt.length === 0 ||
    typeof password !== "string" ||
    password.length === 0 ||
    typeof expectedHash !== "string" ||
    expectedHash.length === 0
  ) {
    return false;
  }
  const actualHash = hashGiftPassword(secret, salt, password);
  return timingSafeEqual(actualHash, expectedHash);
}
