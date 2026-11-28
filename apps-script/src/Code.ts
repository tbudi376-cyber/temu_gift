import { timingSafeEqual } from "./core/crypto";
import {
  errorResponse,
  okResponse,
  parseJsonBody,
  validateSpikeUploadPayload,
} from "./core/envelope";
import { cleanupSpikeFiles, saveSpikePhoto } from "./drive";
import { measureSheetReadForSpike, setupDatabase } from "./sheets";

let containerWarm = false;

function jsonOutput(payload: unknown): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function verifySpikeKey(candidate: unknown): boolean {
  const expected = (
    PropertiesService.getScriptProperties().getProperty("SPIKE_SECRET") ?? ""
  ).trim();
  if (!expected || typeof candidate !== "string") {
    return false;
  }
  return timingSafeEqual(expected, candidate.trim());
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
      phase: 0,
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
          phase: 0,
          method: "POST",
          timestamp: new Date().toISOString(),
          serverMs: Date.now() - started,
        }),
      );
    }

    if (action === "spike_latency") {
      const coldStartHint = !containerWarm;
      containerWarm = true;
      const stats = measureSheetReadForSpike();
      return jsonOutput(
        okResponse({
          status: "ok",
          coldStartHint,
          sheetReadMs: stats.sheetReadMs,
          serverMs: Date.now() - started,
          templateRows: stats.templateRows,
          giftRows: stats.giftRows,
          timestamp: new Date().toISOString(),
        }),
      );
    }

    if (action === "spike_upload") {
      if (!verifySpikeKey(body.spikeKey)) {
        return jsonOutput(
          errorResponse(
            "FORBIDDEN",
            "Kunci spike tidak valid atau SPIKE_SECRET belum diatur di Script Properties.",
          ),
        );
      }

      const validated = validateSpikeUploadPayload(body);
      if (!validated.ok) {
        return jsonOutput(
          errorResponse(validated.error.code, validated.error.message),
        );
      }

      const saved = saveSpikePhoto(validated.value);
      return jsonOutput(
        okResponse({
          ...saved,
          serverMs: Date.now() - started,
        }),
      );
    }

    if (action === "spike_cleanup") {
      if (!verifySpikeKey(body.spikeKey)) {
        return jsonOutput(
          errorResponse(
            "FORBIDDEN",
            "Kunci spike tidak valid atau SPIKE_SECRET belum diatur di Script Properties.",
          ),
        );
      }

      const fileIds = Array.isArray(body.fileIds)
        ? body.fileIds.filter((id): id is string => typeof id === "string")
        : undefined;
      const cleaned = cleanupSpikeFiles(fileIds);
      return jsonOutput(
        okResponse({
          ...cleaned,
          serverMs: Date.now() - started,
        }),
      );
    }

    return jsonOutput(
      errorResponse("INVALID_INPUT", "Action tidak dikenali pada Fase 0."),
    );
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

export { setupDatabase };
