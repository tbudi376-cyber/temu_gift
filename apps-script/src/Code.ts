import {
  adminApproveSelectedOrder,
  adminCreateTestOrder,
  adminExtendSelectedOrder,
  adminInstallOrCheckDailyCronTrigger,
  adminPermanentlyDeleteSelectedOrder,
  adminRejectSelectedOrder,
  adminRunDriveReconciliationCheck,
  adminToggleSuspendSelectedOrder,
  onOpen,
} from "./admin";
import {
  gasRandomBytes,
  getAdminSecret,
  getHmacSecret,
  getOptionalSiteUrl,
} from "./auth";
import { errorResponse, okResponse, parseJsonBody } from "./core/envelope";
import {
  handleGetGift,
  handleGetPublicConfig,
  handleUnlock,
  handleView,
} from "./core/handlers";
import {
  type OrderHandlerDeps,
  handleCheckSlugAvailability,
  handleCreateOrder,
  handleDeletePhoto,
  handleGetOrder,
  handleGetPreview,
  handleSaveOrder,
  handleSubmitOrder,
  handleTrack,
  handleUploadPaymentProof,
  handleUploadPhoto,
} from "./core/order-handlers";
import type { CacheStore } from "./core/ratelimit";
import { handleReport, type ReportHandlerDeps } from "./core/report-handler";
import {
  cleanupOrphanDriveFiles,
  installOrCheckDailyCronTrigger,
  runDailyMaintenance,
  runDriveReconciliationCheck,
} from "./cron";
import { createDriveOrderStore } from "./drive";
import {
  cleanupLiveTestOrders,
  createSheetsRepository,
  seedDefaultMusicTracks,
  seedDemoBirthdayStoryGifts,
  setupDatabase,
} from "./sheets";
import { createTurnstileVerifier } from "./turnstile";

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

export function createGasCacheStore(): CacheStore {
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
    withLock<T>(fn: () => T): T {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(3_000)) {
        throw new Error("SERVER_BUSY");
      }
      try {
        return fn();
      } finally {
        lock.releaseLock();
      }
    },
  };
}

function createOrderHandlerDeps(): OrderHandlerDeps & ReportHandlerDeps {
  return {
    repo: createSheetsRepository(),
    drive: createDriveOrderStore(),
    cache: createGasCacheStore(),
    getHmacSecret,
    getAdminSecret,
    siteBaseUrl: getOptionalSiteUrl(),
    randomBytes: gasRandomBytes,
    turnstile: createTurnstileVerifier(),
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
      phase: 4,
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

    switch (action) {
      case "ping":
        return jsonOutput(
          okResponse({
            status: "ok",
            service: "temu-waktu-gift",
            phase: 4,
            method: "POST",
            timestamp: new Date().toISOString(),
            serverMs: Date.now() - started,
          }),
        );
      case "getPublicConfig":
        return jsonOutput(handleGetPublicConfig(createOrderHandlerDeps()));
      case "getGift":
        return jsonOutput(handleGetGift(body, createOrderHandlerDeps()));
      case "unlock":
        return jsonOutput(handleUnlock(body, createOrderHandlerDeps()));
      case "view":
        return jsonOutput(handleView(body, createOrderHandlerDeps()));
      case "createOrder":
        return jsonOutput(handleCreateOrder(body, createOrderHandlerDeps()));
      case "getOrder":
        return jsonOutput(handleGetOrder(body, createOrderHandlerDeps()));
      case "saveOrder":
        return jsonOutput(handleSaveOrder(body, createOrderHandlerDeps()));
      case "submitOrder":
        return jsonOutput(handleSubmitOrder(body, createOrderHandlerDeps()));
      case "uploadPhoto":
        return jsonOutput(handleUploadPhoto(body, createOrderHandlerDeps()));
      case "deletePhoto":
        return jsonOutput(handleDeletePhoto(body, createOrderHandlerDeps()));
      case "uploadPaymentProof":
        return jsonOutput(
          handleUploadPaymentProof(body, createOrderHandlerDeps()),
        );
      case "track":
        return jsonOutput(handleTrack(body, createOrderHandlerDeps()));
      case "getPreview":
        return jsonOutput(handleGetPreview(body, createOrderHandlerDeps()));
      case "checkSlugAvailability":
        return jsonOutput(
          handleCheckSlugAvailability(body, createOrderHandlerDeps()),
        );
      case "report":
        return jsonOutput(handleReport(body, createOrderHandlerDeps()));
      default:
        return jsonOutput(
          errorResponse("INVALID_INPUT", "Action tidak dikenali."),
        );
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Kesalahan internal.";
    if (rawMsg.startsWith("SERVER_BUSY")) {
      return jsonOutput(
        errorResponse("SERVER_BUSY", "Server sedang sibuk, silakan coba lagi."),
      );
    }
    Logger.log(rawMsg);
    return jsonOutput(
      errorResponse("INTERNAL", "Terjadi kesalahan internal pada server."),
    );
  }
}

export {
  setupDatabase,
  seedDefaultMusicTracks,
  seedDemoBirthdayStoryGifts,
  cleanupLiveTestOrders,
  onOpen,
  adminApproveSelectedOrder,
  adminRejectSelectedOrder,
  adminExtendSelectedOrder,
  adminToggleSuspendSelectedOrder,
  adminPermanentlyDeleteSelectedOrder,
  adminCreateTestOrder,
  adminInstallOrCheckDailyCronTrigger,
  adminRunDriveReconciliationCheck,
  runDailyMaintenance,
  installOrCheckDailyCronTrigger,
  runDriveReconciliationCheck,
  cleanupOrphanDriveFiles,
};
