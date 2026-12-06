export const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Mengambil site key Turnstile dari argumen atau NEXT_PUBLIC_TURNSTILE_SITE_KEY yang sudah dipangkas.
 */
export function getTurnstileSiteKey(raw?: string): string {
  return (raw ?? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
}

/**
 * Menentukan apakah proteksi Cloudflare Turnstile aktif di frontend.
 */
export function isTurnstileEnabled(raw?: string): boolean {
  return getTurnstileSiteKey(raw).length > 0;
}

/**
 * Memvalidasi kesiapan token Turnstile sebelum mengirim permintaan sensitif.
 */
export function canSubmitWithTurnstile(input: {
  enabled: boolean;
  token: string;
}): { allowed: true } | { allowed: false; errorMessage: string } {
  if (!input.enabled) {
    return { allowed: true };
  }
  if (input.token.trim().length === 0) {
    return {
      allowed: false,
      errorMessage: "Harap selesaikan verifikasi keamanan terlebih dahulu.",
    };
  }
  return { allowed: true };
}
