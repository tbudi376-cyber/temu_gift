import { getHmacSecret } from "./auth";
import { errorResponse, okResponse, parseJsonBody } from "./core/envelope";
import {
  type HandlerDeps,
  handleGetGift,
  handleGetPublicConfig,
  handleUnlock,
  handleView,
} from "./core/handlers";
import type { CacheStore } from "./core/ratelimit";
import {
  createSheetsRepository,
  seedDemoBirthdayStoryGifts,
  setupDatabase,
} from "./sheets";

const MAX_GAS_CACHE_TTL_SEC = 21_600;
const MAX_GAS_CACHE_VALUE_CHARS = 95_000;

function jsonOutput(payload: unknown): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function clampGasCacheTtl(sec: number): number {
  if (!Number.isFinite(sec)) {
    return 1;
  }
  const rounded = Math.ceil(sec);
  if (rounded < 1) {
    return 1;
  }
  if (rounded > MAX_GAS_CACHE_TTL_SEC) {
    return MAX_GAS_CACHE_TTL_SEC;
  }
  return rounded;
}

function createGasCacheStore(): CacheStore {
  const scriptCache = CacheService.getScriptCache();
  return {
    get(key: string): string | null {
      if (!scriptCache) {
        return null;
      }
      try {
        return scriptCache.get(key);
      } catch {
        return null;
      }
    },
    put(key: string, value: string, expirationInSeconds: number): void {
      if (!scriptCache || value.length > MAX_GAS_CACHE_VALUE_CHARS) {
        return;
      }
      try {
        scriptCache.put(key, value, clampGasCacheTtl(expirationInSeconds));
      } catch {
        // Abaikan error kuota/ukuran CacheService agar request tetap berjalan.
      }
    },
  };
}

export function doGet(
  e?: GoogleAppsScript.Events.DoGet,
): GoogleAppsScript.Content.TextOutput {
  const started = Date.now();
  const action = (e?.parameter?.action ?? "ping").trim();

  if (action !== "ping") {
    return jsonOutput(
      errorResponse(
        "INVALID_INPUT",
        "Hanya GET ?action=ping yang didukung. Gunakan POST untuk aksi lainnya.",
      ),
    );
  }

  return jsonOutput(
    okResponse({
      status: "ok",
      service: "temu-waktu-gift",
      phase: 1,
      method: "GET",
      timestamp: new Date().toISOString(),
      serverMs: Date.now() - started,
    }),
  );
}

export function doPost(
  e?: GoogleAppsScript.Events.DoPost,
): GoogleAppsScript.Content.TextOutput {
  const started = Date.now();

  try {
    const parsed = parseJsonBody(e?.postData?.contents);
    if (!parsed.ok) {
      return jsonOutput(errorResponse(parsed.error.code, parsed.error.message));
    }

    const body = parsed.body;
    const action = typeof body.action === "string" ? body.action.trim() : "";

    if (action === "ping") {
      return jsonOutput(
        okResponse({
          status: "ok",
          service: "temu-waktu-gift",
          phase: 1,
          method: "POST",
          timestamp: new Date().toISOString(),
          serverMs: Date.now() - started,
        }),
      );
    }

    if (
      action !== "getPublicConfig" &&
      action !== "getGift" &&
      action !== "unlock" &&
      action !== "view"
    ) {
      return jsonOutput(
        errorResponse("INVALID_INPUT", "Action tidak dikenali pada Fase 1."),
      );
    }

    const deps: HandlerDeps = {
      repo: createSheetsRepository(),
      cache: createGasCacheStore(),
      getHmacSecret,
    };

    switch (action) {
      case "getPublicConfig":
        return jsonOutput(handleGetPublicConfig(deps));
      case "getGift":
        return jsonOutput(handleGetGift(body, deps));
      case "unlock":
        return jsonOutput(handleUnlock(body, deps));
      case "view":
        return jsonOutput(handleView(body, deps));
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Kesalahan internal.";
    if (rawMsg.startsWith("SERVER_BUSY")) {
      return jsonOutput(
        errorResponse("SERVER_BUSY", "Server sedang sibuk, silakan coba lagi."),
      );
    }
    if (rawMsg.startsWith("RATE_LIMITED:")) {
      return jsonOutput(
        errorResponse("RATE_LIMITED", rawMsg.replace(/^RATE_LIMITED:\s*/, "")),
      );
    }
    return jsonOutput(errorResponse("INTERNAL", rawMsg));
  }
}

export { setupDatabase, seedDemoBirthdayStoryGifts };
