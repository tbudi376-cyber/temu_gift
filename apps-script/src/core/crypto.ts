const HEX_CHARS = "0123456789abcdef";
const BASE64URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const BASE64URL_LOOKUP = buildBase64UrlLookup();

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function buildBase64UrlLookup(): Int16Array {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < BASE64URL_ALPHABET.length; i += 1) {
    table[BASE64URL_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
}

function rotr(value: number, bits: number): number {
  return ((value >>> bits) | (value << (32 - bits))) >>> 0;
}

/**
 * Perbandingan string waktu-konstan murni (tanpa node:crypto)
 * agar aman dijalankan pada runtime Google Apps Script V8 maupun Node/Vitest.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  const lenA = a.length;
  const lenB = b.length;
  const maxLen = Math.max(lenA, lenB);

  let diff = lenA ^ lenB;
  for (let i = 0; i < maxLen; i += 1) {
    const codeA = i < lenA ? a.charCodeAt(i) : 0;
    const codeB = i < lenB ? b.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }

  return diff === 0;
}

/**
 * Mengonversi string UTF-16 JS menjadi byte UTF-8 murni (tanpa TextEncoder/Buffer).
 */
export function utf8ToBytes(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        const cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        out.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f),
        );
        i += 1;
      } else {
        out.push(0xef, 0xbf, 0xbd);
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      out.push(0xef, 0xbf, 0xbd);
    } else {
      out.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(out);
}

/**
 * Mengonversi byte UTF-8 menjadi string JS murni (tanpa TextDecoder/Buffer).
 */
export function bytesToUtf8(bytes: Uint8Array): string {
  const parts: string[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i];
    if (b0 < 0x80) {
      parts.push(String.fromCharCode(b0));
      i += 1;
    } else if (b0 >= 0xc2 && b0 <= 0xdf && i + 1 < bytes.length) {
      const b1 = bytes[i + 1];
      if ((b1 & 0xc0) === 0x80) {
        parts.push(String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f)));
        i += 2;
      } else {
        parts.push("\ufffd");
        i += 1;
      }
    } else if (b0 >= 0xe0 && b0 <= 0xef && i + 2 < bytes.length) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      const validCont = (b1 & 0xc0) === 0x80 && (b2 & 0xc0) === 0x80;
      const validRange = !(b0 === 0xe0 && b1 < 0xa0) && !(b0 === 0xed && b1 >= 0xa0);
      if (validCont && validRange) {
        const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
        parts.push(String.fromCharCode(cp));
        i += 3;
      } else {
        parts.push("\ufffd");
        i += 1;
      }
    } else if (b0 >= 0xf0 && b0 <= 0xf4 && i + 3 < bytes.length) {
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      const b3 = bytes[i + 3];
      const validCont =
        (b1 & 0xc0) === 0x80 && (b2 & 0xc0) === 0x80 && (b3 & 0xc0) === 0x80;
      const validRange = !(b0 === 0xf0 && b1 < 0x90) && !(b0 === 0xf4 && b1 > 0x8f);
      if (validCont && validRange) {
        const cp =
          (((b0 & 0x07) << 18) |
            ((b1 & 0x3f) << 12) |
            ((b2 & 0x3f) << 6) |
            (b3 & 0x3f)) -
          0x10000;
        parts.push(String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)));
        i += 4;
      } else {
        parts.push("\ufffd");
        i += 1;
      }
    } else {
      parts.push("\ufffd");
      i += 1;
    }
  }
  return parts.join("");
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    hex += HEX_CHARS[b >>> 4] + HEX_CHARS[b & 0x0f];
  }
  return hex;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;

    out += BASE64URL_ALPHABET[(triplet >>> 18) & 0x3f];
    out += BASE64URL_ALPHABET[(triplet >>> 12) & 0x3f];
    if (has1) {
      out += BASE64URL_ALPHABET[(triplet >>> 6) & 0x3f];
    }
    if (has2) {
      out += BASE64URL_ALPHABET[triplet & 0x3f];
    }
  }
  return out;
}

export function base64UrlToBytes(input: string): Uint8Array | null {
  const len = input.length;
  if (len === 0) {
    return new Uint8Array(0);
  }
  const rem = len % 4;
  if (rem === 1) {
    return null;
  }

  const outLen = Math.floor(len / 4) * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const c0 = decodeBase64UrlChar(input, i);
    const c1 = decodeBase64UrlChar(input, i + 1);
    if (c0 < 0 || c1 < 0) {
      return null;
    }

    const has2 = i + 2 < len;
    const has3 = i + 3 < len;
    const c2 = has2 ? decodeBase64UrlChar(input, i + 2) : 0;
    const c3 = has3 ? decodeBase64UrlChar(input, i + 3) : 0;
    if (c2 < 0 || c3 < 0) {
      return null;
    }

    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out[outIdx] = (triplet >>> 16) & 0xff;
    outIdx += 1;
    if (has2) {
      out[outIdx] = (triplet >>> 8) & 0xff;
      outIdx += 1;
    }
    if (has3) {
      out[outIdx] = triplet & 0xff;
      outIdx += 1;
    }
  }

  return out;
}

function decodeBase64UrlChar(input: string, index: number): number {
  const code = input.charCodeAt(index);
  return code < 128 ? BASE64URL_LOOKUP[code] : -1;
}

/**
 * Implementasi murni SHA-256 sesuai FIPS 180-4.
 */
export function sha256(data: Uint8Array): Uint8Array {
  const len = data.length;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[len] = 0x80;

  const bitLenHigh = Math.floor(len / 0x20000000);
  const bitLenLow = (len << 3) >>> 0;
  padded[paddedLen - 8] = (bitLenHigh >>> 24) & 0xff;
  padded[paddedLen - 7] = (bitLenHigh >>> 16) & 0xff;
  padded[paddedLen - 6] = (bitLenHigh >>> 8) & 0xff;
  padded[paddedLen - 5] = bitLenHigh & 0xff;
  padded[paddedLen - 4] = (bitLenLow >>> 24) & 0xff;
  padded[paddedLen - 3] = (bitLenLow >>> 16) & 0xff;
  padded[paddedLen - 2] = (bitLenLow >>> 8) & 0xff;
  padded[paddedLen - 1] = bitLenLow & 0xff;

  const h = new Uint32Array(SHA256_INIT);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const j = offset + i * 4;
      w[i] =
        ((padded[j] << 24) |
          (padded[j + 1] << 16) |
          (padded[j + 2] << 8) |
          padded[j + 3]) >>>
        0;
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h[0];
    let b = h[1];
    let c = h[2];
    let d = h[3];
    let e = h[4];
    let f = h[5];
    let g = h[6];
    let hh = h[7];

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  const digest = new Uint8Array(32);
  for (let i = 0; i < 8; i += 1) {
    const word = h[i];
    const j = i * 4;
    digest[j] = (word >>> 24) & 0xff;
    digest[j + 1] = (word >>> 16) & 0xff;
    digest[j + 2] = (word >>> 8) & 0xff;
    digest[j + 3] = word & 0xff;
  }
  return digest;
}

/**
 * Implementasi murni HMAC-SHA256 sesuai RFC 2104 (block size 64 byte).
 */
export function hmacSha256(secret: string, message: string): Uint8Array {
  const BLOCK_SIZE = 64;
  let keyBytes = utf8ToBytes(secret);
  if (keyBytes.length > BLOCK_SIZE) {
    keyBytes = sha256(keyBytes);
  }

  const keyBlock = new Uint8Array(BLOCK_SIZE);
  keyBlock.set(keyBytes);

  const msgBytes = utf8ToBytes(message);
  const innerInput = new Uint8Array(BLOCK_SIZE + msgBytes.length);
  for (let i = 0; i < BLOCK_SIZE; i += 1) {
    innerInput[i] = keyBlock[i] ^ 0x36;
  }
  innerInput.set(msgBytes, BLOCK_SIZE);

  const innerHash = sha256(innerInput);
  const outerInput = new Uint8Array(BLOCK_SIZE + innerHash.length);
  for (let i = 0; i < BLOCK_SIZE; i += 1) {
    outerInput[i] = keyBlock[i] ^ 0x5c;
  }
  outerInput.set(innerHash, BLOCK_SIZE);

  return sha256(outerInput);
}

export function hmacSha256Hex(secret: string, message: string): string {
  return bytesToHex(hmacSha256(secret, message));
}

export function hmacSha256Base64Url(secret: string, message: string): string {
  return bytesToBase64Url(hmacSha256(secret, message));
}
