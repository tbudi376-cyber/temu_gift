import type {
  TurnstileVerifier,
  TurnstileVerifyResult,
} from "./core/order-handlers";

const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Memverifikasi token Cloudflare Turnstile via UrlFetchApp apabila Script Property
 * TURNSTILE_SECRET terpasang. Jika TURNSTILE_SECRET kosong, verifikasi dilewati (bypass).
 * Bersifat fail-closed saat TURNSTILE_SECRET aktif.
 */
export function verifyTurnstileToken(token: string): boolean {
  const secret = (
    PropertiesService.getScriptProperties().getProperty("TURNSTILE_SECRET") ??
    ""
  ).trim();

  if (secret.length === 0) {
    return true;
  }

  const cleanToken = typeof token === "string" ? token.trim() : "";
  if (cleanToken.length === 0 || cleanToken.length > 2048) {
    return false;
  }

  try {
    const response = UrlFetchApp.fetch(TURNSTILE_VERIFY_URL, {
      method: "post",
      payload: {
        secret,
        response: cleanToken,
      },
      muteHttpExceptions: true,
    });

    if (typeof response.getResponseCode === "function") {
      const status = response.getResponseCode();
      if (status < 200 || status >= 300) {
        return false;
      }
    }

    const parsed = JSON.parse(response.getContentText()) as {
      success?: unknown;
    };
    return parsed?.success === true;
  } catch (err) {
    if (typeof Logger !== "undefined") {
      const msg = err instanceof Error ? err.message : String(err ?? "");
      Logger.log(`Turnstile verify error: ${msg}`);
    }
    return false;
  }
}

export function createTurnstileVerifier(): TurnstileVerifier {
  return {
    verify(token: string): TurnstileVerifyResult {
      const ok = verifyTurnstileToken(token);
      return ok
        ? { ok: true }
        : {
            ok: false,
            error:
              "Verifikasi keamanan gagal. Silakan muat ulang dan coba lagi.",
          };
    },
  };
}
