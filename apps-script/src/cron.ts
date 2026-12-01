import {
  type CronMaintenanceReport,
  runDailyMaintenanceCore,
} from "./core/cron-logic";
import { createDriveOrderStore } from "./drive";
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
