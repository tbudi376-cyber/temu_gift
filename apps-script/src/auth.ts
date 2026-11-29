import { sha256, utf8ToBytes } from "./core/crypto";
import { assertValidHmacSecret } from "./core/tokens";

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
