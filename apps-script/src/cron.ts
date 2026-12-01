import {
  type CronMaintenanceReport,
  runDailyMaintenanceCore,
} from "./core/cron-logic";
import {
  type ReconcileDriveReport,
  reconcileOrphanDriveFilesCore,
} from "./core/reconcile";
import {
  createDriveOrderStore,
  getProtectedDriveFolderIds,
  listDriveInventoryForReconciliation,
} from "./drive";
import { createSheetsRepository } from "./sheets";

const DAILY_CRON_HANDLER = "runDailyMaintenance";
const DAILY_CRON_HOUR = 3;

export interface DailyCronTriggerInstallResult {
  status: "created" | "already_installed" | "deduplicated";
  triggerCount: number;
  handler: "runDailyMaintenance";
  hour: number;
}

/**
 * Fungsi trigger harian tunggal untuk membersihkan draf kedaluwarsa, menandai gift active kedaluwarsa,
 * dan menghapus permanen order expired yang melewati masa tenggang.
 */
export function runDailyMaintenance(): CronMaintenanceReport {
  const report = runDailyMaintenanceCore({
    repo: createSheetsRepository(),
    drive: createDriveOrderStore(),
  });
  if (typeof Logger !== "undefined" && typeof Logger.log === "function") {
    Logger.log(JSON.stringify(report));
  }
  return report;
}

/**
 * Memastikan tepat 1 trigger harian (`everyDays(1).atHour(3)`) terpasang untuk `runDailyMaintenance`.
 * Bersifat idempoten dan membersihkan duplikat bila terdapat lebih dari 1 trigger.
 */
export function installOrCheckDailyCronTrigger(): DailyCronTriggerInstallResult {
  const existing = ScriptApp.getProjectTriggers().filter(
    (trigger) => trigger.getHandlerFunction() === DAILY_CRON_HANDLER,
  );

  if (existing.length === 0) {
    ScriptApp.newTrigger(DAILY_CRON_HANDLER)
      .timeBased()
      .everyDays(1)
      .atHour(DAILY_CRON_HOUR)
      .create();
    return {
      status: "created",
      triggerCount: 1,
      handler: DAILY_CRON_HANDLER,
      hour: DAILY_CRON_HOUR,
    };
  }

  if (existing.length === 1) {
    return {
      status: "already_installed",
      triggerCount: 1,
      handler: DAILY_CRON_HANDLER,
      hour: DAILY_CRON_HOUR,
    };
  }

  for (let i = 1; i < existing.length; i += 1) {
    ScriptApp.deleteTrigger(existing[i]);
  }
  return {
    status: "deduplicated",
    triggerCount: 1,
    handler: DAILY_CRON_HANDLER,
    hour: DAILY_CRON_HOUR,
  };
}

function readOptionalReconcileActor(): string {
  try {
    if (
      typeof Session !== "undefined" &&
      typeof Session.getActiveUser === "function"
    ) {
      const email = Session.getActiveUser().getEmail().trim();
      if (email.length > 0) {
        return email;
      }
    }
  } catch {
    // Abaikan bila Session tidak tersedia pada eksekusi trigger/non-interaktif.
  }
  return "system-reconcile";
}

/**
 * Menjalankan pemeriksaan rekonsiliasi file & folder Drive yatim dalam mode dry-run (tidak menghapus Drive).
 * Aman dipanggil dari menu Google Sheet maupun editor Apps Script; menulis ringkasan `RECONCILE_DRIVE_DRY_RUN` ke `Audit`.
 */
export function runDriveReconciliationCheck(): ReconcileDriveReport {
  const report = reconcileOrphanDriveFilesCore(
    {
      repo: createSheetsRepository(),
      drive: createDriveOrderStore(),
      listDriveInventory: listDriveInventoryForReconciliation,
      protectedFolderIds: getProtectedDriveFolderIds(),
      adminEmail: readOptionalReconcileActor(),
    },
    { dryRun: true },
  );
  if (typeof Logger !== "undefined" && typeof Logger.log === "function") {
    Logger.log(JSON.stringify(report));
  }
  return report;
}

/**
 * Fungsi khusus editor Apps Script untuk menghapus permanen file lalu folder Drive yatim
 * secara berbatch dengan batas waktu & jumlah batch, lalu menulis `RECONCILE_DRIVE_CLEANUP` ke `Audit`.
 */
export function cleanupOrphanDriveFiles(opts?: {
  batchLimit?: number;
  maxDurationMs?: number;
}): ReconcileDriveReport {
  const report = reconcileOrphanDriveFilesCore(
    {
      repo: createSheetsRepository(),
      drive: createDriveOrderStore(),
      listDriveInventory: listDriveInventoryForReconciliation,
      protectedFolderIds: getProtectedDriveFolderIds(),
      adminEmail: readOptionalReconcileActor(),
    },
    {
      dryRun: false,
      batchLimit: opts?.batchLimit,
      maxDurationMs: opts?.maxDurationMs,
    },
  );
  if (typeof Logger !== "undefined" && typeof Logger.log === "function") {
    Logger.log(JSON.stringify(report));
  }
  return report;
}
