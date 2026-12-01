import { sha256, utf8ToBytes } from "./core/crypto";
import {
  assertValidAdminSecret,
  assertValidHmacSecret,
  normalizeSiteBaseUrl,
} from "./core/tokens";

/**
 * Membaca HMAC_SECRET dari Script Properties tanpa nilai fallback hardcoded.
 */
export function getHmacSecret(): string {
  const secret =
    PropertiesService.getScriptProperties().getProperty("HMAC_SECRET") ?? "";
  assertValidHmacSecret(secret);
  return secret;
}

/**
 * Membaca ADMIN_SECRET dari Script Properties secara fail-closed tanpa fallback hardcoded.
 */
export function getAdminSecret(): string {
  const secret =
    PropertiesService.getScriptProperties().getProperty("ADMIN_SECRET") ?? "";
  assertValidAdminSecret(secret);
  return secret;
}

/**
 * Membaca ADMIN_SECRET secara opsional: mengembalikan null bila belum disetel/kosong,
 * tetapi tetap melempar error bila sudah disetel dengan panjang < 16 karakter.
 */
export function getOptionalAdminSecret(): string | null {
  const raw =
    PropertiesService.getScriptProperties().getProperty("ADMIN_SECRET");
  if (raw === null || raw.trim().length === 0) {
    return null;
  }
  assertValidAdminSecret(raw);
  return raw;
}

/**
 * Membaca SITE_URL opsional dari Script Properties dengan validasi skema http(s)://.
 */
export function getOptionalSiteUrl(): string {
  const raw =
    PropertiesService.getScriptProperties().getProperty("SITE_URL") ?? "";
  return normalizeSiteBaseUrl(raw);
}

/**
 * Menghasilkan byte acak pada runtime GAS V8 menggunakan Utilities.getUuid()
 * yang di-hash dengan SHA-256 murni hingga panjang yang diminta terpenuhi.
 */
export function gasRandomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error("Panjang byte acak harus berupa bilangan bulat tidak negatif.");
  }
  if (length === 0) {
    return new Uint8Array(0);
  }

  const out = new Uint8Array(length);
  let offset = 0;
  let counter = 0;

  while (offset < length) {
    const seed = `${Utilities.getUuid()}:${Utilities.getUuid()}:${counter}`;
    counter += 1;
    const chunk = sha256(utf8ToBytes(seed));
    const take = Math.min(chunk.length, length - offset);
    out.set(chunk.subarray(0, take), offset);
    offset += take;
  }

  return out;
}
