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
