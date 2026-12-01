import {
  type AdminRepository,
  DEMO_ORDER_CODES,
  permanentlyDeleteOrder,
} from "./admin-actions";
import { type GiftRecord, parsePositiveIntSetting } from "./handlers";
import type { OrderDriveStore } from "./order-handlers";
import { canTransition, isDraftExpired } from "./status";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_GRACE_DAYS = 30;

export const DEFAULT_CRON_MAX_DURATION_MS = 270_000;
export const DEFAULT_CRON_BATCH_LIMIT = 50;

export type CronMaintenanceStep =
  | "draft_cleanup"
  | "expire_active"
  | "grace_cleanup";

export interface CronMaintenanceError {
  orderCode: string;
  step: CronMaintenanceStep;
  message: string;
}

export interface CronMaintenanceReport {
  ok: boolean;
  draftsDeleted: number;
  giftsExpired: number;
  expiredDeleted: number;
  skippedDemo: number;
  processedTotal: number;
  stoppedEarly: boolean;
  errors: CronMaintenanceError[];
  durationMs: number;
  timestamp: string;
}

export interface CronMaintenanceDeps {
  repo: AdminRepository;
  drive: Pick<OrderDriveStore, "removeFilePermanently">;
  nowMs?: () => number;
  batchLimit?: number;
  maxDurationMs?: number;
}

interface CronCandidate {
  orderCode: string;
  step: CronMaintenanceStep;
}

function resolveNowMs(deps: CronMaintenanceDeps): number {
  return deps.nowMs ? deps.nowMs() : Date.now();
}

function resolveBatchLimit(raw?: number): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  return DEFAULT_CRON_BATCH_LIMIT;
}

function resolveMaxDurationMs(raw?: number): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return raw;
  }
  return DEFAULT_CRON_MAX_DURATION_MS;
}

function parseGiftExpiresMs(gift: GiftRecord | undefined): number | null {
  if (!gift) {
    return null;
  }
  const trimmed = typeof gift.expiresAt === "string" ? gift.expiresAt.trim() : "";
  if (trimmed.length === 0) {
    return null;
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Menjalankan pemeliharaan harian FR-F1 secara idempoten dan berbatch:
 * (a) hapus permanen draf & awaiting_payment yang melewati draft_expires_at,
 * (b) tandai active dengan expires_at <= now menjadi expired,
 * (c) hapus permanen expired yang melewati grace_days.
 */
export function runDailyMaintenanceCore(
  deps: CronMaintenanceDeps,
): CronMaintenanceReport {
  const startMs = resolveNowMs(deps);
  const batchLimit = resolveBatchLimit(deps.batchLimit);
  const maxDurationMs = resolveMaxDurationMs(deps.maxDurationMs);

  const settings = deps.repo.readSettingsMap();
  const graceDays = parsePositiveIntSetting(
    settings.grace_days,
    DEFAULT_GRACE_DAYS,
  );

  const orders = deps.repo.listAllOrders();
  const gifts = deps.repo.listAllGifts();
  const giftByOrderCode = new Map<string, GiftRecord>();
  for (const gift of gifts) {
    const code = gift.orderCode.trim().toUpperCase();
    if (code.length > 0 && !giftByOrderCode.has(code)) {
      giftByOrderCode.set(code, gift);
    }
  }

  let skippedDemo = 0;
  const candidates: CronCandidate[] = [];

  for (const order of orders) {
    const code = order.orderCode.trim().toUpperCase();
    if (code.length === 0) {
      continue;
    }

    if (order.status === "draft" || order.status === "awaiting_payment") {
      if (!isDraftExpired(order.status, order.draftExpiresAt, startMs)) {
        continue;
      }
      if (DEMO_ORDER_CODES.has(code)) {
        skippedDemo += 1;
        continue;
      }
      candidates.push({ orderCode: code, step: "draft_cleanup" });
      continue;
    }

    if (order.status === "active") {
      const expiresMs = parseGiftExpiresMs(giftByOrderCode.get(code));
      if (expiresMs === null || expiresMs > startMs) {
        continue;
      }
      if (!canTransition("active", "expired")) {
        continue;
      }
      if (DEMO_ORDER_CODES.has(code)) {
        skippedDemo += 1;
        continue;
      }
      candidates.push({ orderCode: code, step: "expire_active" });
      continue;
    }

    if (order.status === "expired") {
      const expiresMs = parseGiftExpiresMs(giftByOrderCode.get(code));
      if (expiresMs === null || startMs < expiresMs + graceDays * DAY_MS) {
        continue;
      }
      if (DEMO_ORDER_CODES.has(code)) {
        skippedDemo += 1;
        continue;
      }
      candidates.push({ orderCode: code, step: "grace_cleanup" });
    }
  }

  let draftsDeleted = 0;
  let giftsExpired = 0;
  let expiredDeleted = 0;
  let attempted = 0;
  let stoppedEarly = false;
  const errors: CronMaintenanceError[] = [];

  for (const candidate of candidates) {
    if (attempted >= batchLimit) {
      stoppedEarly = true;
      break;
    }

    const currentNowMs = resolveNowMs(deps);
    if (currentNowMs - startMs >= maxDurationMs) {
      stoppedEarly = true;
      break;
    }

    attempted += 1;

    if (candidate.step === "expire_active") {
      try {
        deps.repo.updateOrderAndGift({
          orderCode: candidate.orderCode,
          orderPatch: {
            status: "expired",
            updatedAt: new Date(currentNowMs).toISOString(),
          },
          guard: {
            allowedStatuses: ["active"],
          },
        });
        giftsExpired += 1;
      } catch (err) {
        errors.push({
          orderCode: candidate.orderCode,
          step: "expire_active",
          message:
            err instanceof Error
              ? err.message
              : String(err ?? "Gagal menandai order kedaluwarsa."),
        });
      }
      continue;
    }

    const reason =
      candidate.step === "draft_cleanup"
        ? "cron_draft_expired"
        : "cron_grace_expired";

    try {
      const res = permanentlyDeleteOrder(
        candidate.orderCode,
        {
          repo: deps.repo,
          drive: deps.drive,
          adminEmail: "system-cron",
          nowMs: () => currentNowMs,
        },
        {
          skipAudit: true,
          actorLabel: "system-cron",
          reason,
        },
      );

      if (res.ok) {
        if (candidate.step === "draft_cleanup") {
          draftsDeleted += 1;
        } else {
          expiredDeleted += 1;
        }
      } else {
        errors.push({
          orderCode: candidate.orderCode,
          step: candidate.step,
          message: res.message,
        });
      }
    } catch (err) {
      errors.push({
        orderCode: candidate.orderCode,
        step: candidate.step,
        message:
          err instanceof Error
            ? err.message
            : String(err ?? "Kesalahan penghapusan cron."),
      });
    }
  }

  const endMs = resolveNowMs(deps);
  const durationMs = Math.max(0, endMs - startMs);
  const timestamp = new Date(endMs).toISOString();
  const processedTotal = draftsDeleted + giftsExpired + expiredDeleted;

  const report: CronMaintenanceReport = {
    ok: errors.length === 0,
    draftsDeleted,
    giftsExpired,
    expiredDeleted,
    skippedDemo,
    processedTotal,
    stoppedEarly,
    errors,
    durationMs,
    timestamp,
  };

  deps.repo.appendAuditEntry({
    timestamp,
    adminEmail: "system-cron",
    action: "CRON_DAILY_MAINTENANCE",
    orderCode: "",
    detail: JSON.stringify({
      ok: report.ok,
      draftsDeleted,
      giftsExpired,
      expiredDeleted,
      skippedDemo,
      processedTotal,
      stoppedEarly,
      errorCount: errors.length,
      errors: errors.slice(0, 10),
      durationMs,
      batchLimit,
      graceDays,
    }),
  });

  return report;
}
