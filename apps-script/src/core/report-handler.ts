import { generatePublicId, type RandomBytesFn } from "./codes";
import { type ApiResponse, errorResponse, okResponse } from "./envelope";
import type { GiftRecord, OrderRecord, ReportRecord } from "./handlers";
import type { TurnstileVerifier, TurnstileVerifyResult } from "./order-handlers";
import { hasFormulaTriggerPrefix } from "./order-validation";
import {
  type CacheStore,
  checkAndConsumeRateLimit,
  REPORT_GLOBAL_RATE_LIMIT,
  REPORT_PER_GIFT_RATE_LIMIT,
  sanitizeCacheSegment,
} from "./ratelimit";

export const REPORT_REASONS = [
  "harassment",
  "unauthorized_photo",
  "inappropriate_content",
  "hate_speech",
  "spam_scam",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const MAX_REPORT_NOTE_LENGTH = 500;
const MAX_PUBLIC_ID_LENGTH = 120;
const REPORT_ID_RANDOM_LENGTH = 12;

export interface ReportRepository {
  findGiftBySlugOrPublicId(slugOrPid: string): GiftRecord | null;
  findOrderByCode(orderCode: string): OrderRecord | null;
  addReportRecord(report: ReportRecord): void;
}

export interface ReportHandlerDeps {
  repo: ReportRepository;
  cache: CacheStore;
  randomBytes: RandomBytesFn;
  turnstile?: TurnstileVerifier;
  nowMs?: () => number;
}

export interface ReportHandlerData {
  reportId: string;
  status: "open";
  createdAt: string;
}

function isReportReason(value: string): value is ReportReason {
  return (REPORT_REASONS as readonly string[]).includes(value);
}

/**
 * Mencatat laporan konten gift dari penerima ke tab Reports.
 * Urutan kunci dijaga ketat: rate limit (cache.withLock) selalu selesai sebelum addReportRecord (withScriptLock).
 */
export function handleReport(
  body: Record<string, unknown>,
  deps: ReportHandlerDeps,
): ApiResponse<ReportHandlerData> {
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();

  for (const rawTrap of [body.honeypot, body.website]) {
    if (typeof rawTrap === "string" && rawTrap.trim().length > 0) {
      return errorResponse("INVALID_INPUT", "Permintaan tidak valid.");
    }
    if (
      rawTrap !== undefined &&
      rawTrap !== null &&
      typeof rawTrap !== "string"
    ) {
      return errorResponse("INVALID_INPUT", "Permintaan tidak valid.");
    }
  }

  const publicId =
    typeof body.publicId === "string" ? body.publicId.trim() : "";
  if (publicId.length === 0) {
    return errorResponse("INVALID_INPUT", "publicId tidak boleh kosong.");
  }
  if (publicId.length > MAX_PUBLIC_ID_LENGTH) {
    return errorResponse(
      "INVALID_INPUT",
      `publicId maksimal ${MAX_PUBLIC_ID_LENGTH} karakter.`,
    );
  }

  const rawReason =
    typeof body.reason === "string" ? body.reason.trim() : "";
  if (!isReportReason(rawReason)) {
    return errorResponse("INVALID_INPUT", "Alasan laporan tidak valid.");
  }

  if (
    body.note !== undefined &&
    body.note !== null &&
    typeof body.note !== "string"
  ) {
    return errorResponse(
      "INVALID_INPUT",
      "Catatan laporan harus berupa teks.",
    );
  }
  const rawNote = typeof body.note === "string" ? body.note : "";
  if (hasFormulaTriggerPrefix(rawNote)) {
    return errorResponse(
      "INVALID_INPUT",
      "Catatan laporan tidak boleh diawali karakter formula.",
    );
  }
  const note = rawNote.trim();
  if (note.length > MAX_REPORT_NOTE_LENGTH) {
    return errorResponse(
      "INVALID_INPUT",
      `Catatan laporan maksimal ${MAX_REPORT_NOTE_LENGTH} karakter.`,
    );
  }

  if (deps.turnstile) {
    const turnstileToken =
      typeof body.turnstileToken === "string" ? body.turnstileToken.trim() : "";
    let verified: TurnstileVerifyResult;
    try {
      verified = deps.turnstile.verify(turnstileToken);
    } catch {
      return errorResponse(
        "INTERNAL",
        "Gagal memverifikasi keamanan. Silakan coba lagi.",
      );
    }
    if (!verified.ok) {
      return errorResponse(
        "FORBIDDEN",
        verified.error?.trim() ||
          "Verifikasi keamanan gagal. Silakan muat ulang dan coba lagi.",
      );
    }
  }

  const cleanPid = sanitizeCacheSegment(publicId) || publicId;
  const perGiftRl = checkAndConsumeRateLimit(
    deps.cache,
    { key: `report:${cleanPid}`, ...REPORT_PER_GIFT_RATE_LIMIT, atomic: true },
    nowMs,
  );
  if (!perGiftRl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak laporan untuk gift ini. Coba lagi dalam ${perGiftRl.retryAfterSec} detik.`,
    );
  }

  const globalRl = checkAndConsumeRateLimit(
    deps.cache,
    { key: "report:global", ...REPORT_GLOBAL_RATE_LIMIT, atomic: true },
    nowMs,
  );
  if (!globalRl.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      `Terlalu banyak laporan saat ini. Coba lagi dalam ${globalRl.retryAfterSec} detik.`,
    );
  }

  const gift = deps.repo.findGiftBySlugOrPublicId(publicId);
  if (
    !gift ||
    gift.publicId !== publicId ||
    gift.orderCode.trim().length === 0
  ) {
    return errorResponse("NOT_FOUND", "Gift tidak ditemukan.");
  }

  const order = deps.repo.findOrderByCode(gift.orderCode);
  if (!order || order.status === "deleted") {
    return errorResponse("NOT_FOUND", "Gift tidak ditemukan.");
  }

  const reportId = `rpt_${generatePublicId(deps.randomBytes, REPORT_ID_RANDOM_LENGTH)}`;
  const createdAt = new Date(nowMs).toISOString();
  const record: ReportRecord = {
    reportId,
    publicId: gift.publicId,
    reason: rawReason,
    note,
    status: "open",
    createdAt,
  };

  deps.repo.addReportRecord(record);

  return okResponse<ReportHandlerData>({
    reportId,
    status: "open",
    createdAt,
  });
}
