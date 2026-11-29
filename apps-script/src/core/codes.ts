import { bytesToBase64Url } from "./crypto";

export type RandomBytesFn = (length: number) => Uint8Array;

export const ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const PUBLIC_ID_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

const ORDER_CODE_LENGTH = 8;
const DEFAULT_PUBLIC_ID_LENGTH = 12;
const DEFAULT_TOKEN_BYTE_LENGTH = 32;

const ORDER_CODE_REGEX = /^TW-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;
const PUBLIC_ID_REGEX = /^[23456789abcdefghjkmnpqrstuvwxyz]{12}$/;

/**
 * Mengambil karakter acak tanpa modulo bias menggunakan rejection sampling.
 * Untuk alfabet 31 karakter, batas atas adalah 248 (31 * 8); byte >= 248 dilewati.
 */
function sampleFromAlphabet(
  randomBytes: RandomBytesFn,
  alphabet: string,
  length: number,
): string {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Error("Panjang kode acak harus berupa bilangan bulat positif.");
  }

  const alphabetLen = alphabet.length;
  const limit = Math.floor(256 / alphabetLen) * alphabetLen;
  const maxBatches = Math.max(32, length * 32);

  let out = "";
  let batches = 0;

  while (out.length < length) {
    if (batches >= maxBatches) {
      throw new Error("Sumber byte acak terus menghasilkan nilai di luar batas.");
    }
    batches += 1;

    const remaining = length - out.length;
    const batch = randomBytes(remaining);
    if (!(batch instanceof Uint8Array) || batch.length === 0) {
      throw new Error("randomBytes harus mengembalikan Uint8Array tidak kosong.");
    }

    for (let i = 0; i < batch.length && out.length < length; i += 1) {
      const byte = batch[i];
      if (byte < limit) {
        out += alphabet[byte % alphabetLen];
      }
    }
  }

  return out;
}

export function generateOrderCode(randomBytes: RandomBytesFn): string {
  return `TW-${sampleFromAlphabet(randomBytes, ORDER_CODE_ALPHABET, ORDER_CODE_LENGTH)}`;
}

export function generatePublicId(
  randomBytes: RandomBytesFn,
  length = DEFAULT_PUBLIC_ID_LENGTH,
): string {
  return sampleFromAlphabet(randomBytes, PUBLIC_ID_ALPHABET, length);
}

export function generateRandomToken(
  randomBytes: RandomBytesFn,
  byteLength = DEFAULT_TOKEN_BYTE_LENGTH,
): string {
  if (!Number.isInteger(byteLength) || byteLength <= 0) {
    throw new Error("Panjang byte token harus berupa bilangan bulat positif.");
  }

  const bytes = randomBytes(byteLength);
  if (!(bytes instanceof Uint8Array) || bytes.length < byteLength) {
    throw new Error(
      "randomBytes mengembalikan panjang byte kurang dari yang diminta.",
    );
  }

  const slice =
    bytes.length === byteLength ? bytes : bytes.subarray(0, byteLength);
  return bytesToBase64Url(slice);
}

export function isValidOrderCode(code: string): boolean {
  return typeof code === "string" && ORDER_CODE_REGEX.test(code);
}

export function isValidPublicId(pid: string): boolean {
  return typeof pid === "string" && PUBLIC_ID_REGEX.test(pid);
}
