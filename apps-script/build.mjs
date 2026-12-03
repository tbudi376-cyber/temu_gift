import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const distDir = resolve("dist");
mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: ["src/Code.ts"],
  bundle: true,
  format: "iife",
  globalName: "__TemuWaktuApp",
  target: "es2020",
  outfile: resolve(distDir, "Code.js"),
  banner: {
    js: "// Bundled by esbuild for Google Apps Script V8. Edit src/*.ts, not dist/Code.js.",
  },
  footer: {
    js: [
      "function doGet(e) { return __TemuWaktuApp.doGet(e); }",
      "function doPost(e) { return __TemuWaktuApp.doPost(e); }",
      "function setupDatabase() { return __TemuWaktuApp.setupDatabase(); }",
      "function seedDefaultMusicTracks() { return __TemuWaktuApp.seedDefaultMusicTracks(); }",
      "function seedDemoBirthdayStoryGifts() { return __TemuWaktuApp.seedDemoBirthdayStoryGifts(); }",
      "function cleanupLiveTestOrders(orderCodes) { return __TemuWaktuApp.cleanupLiveTestOrders(orderCodes); }",
      "function onOpen() { return __TemuWaktuApp.onOpen(); }",
      "function adminApproveSelectedOrder() { return __TemuWaktuApp.adminApproveSelectedOrder(); }",
      "function adminRejectSelectedOrder() { return __TemuWaktuApp.adminRejectSelectedOrder(); }",
      "function adminExtendSelectedOrder() { return __TemuWaktuApp.adminExtendSelectedOrder(); }",
      "function adminToggleSuspendSelectedOrder() { return __TemuWaktuApp.adminToggleSuspendSelectedOrder(); }",
      "function adminPermanentlyDeleteSelectedOrder() { return __TemuWaktuApp.adminPermanentlyDeleteSelectedOrder(); }",
      "function adminCreateTestOrder() { return __TemuWaktuApp.adminCreateTestOrder(); }",
      "function adminInstallOrCheckDailyCronTrigger() { return __TemuWaktuApp.adminInstallOrCheckDailyCronTrigger(); }",
      "function adminRunDriveReconciliationCheck() { return __TemuWaktuApp.adminRunDriveReconciliationCheck(); }",
      "function runDailyMaintenance() { return __TemuWaktuApp.runDailyMaintenance(); }",
      "function installOrCheckDailyCronTrigger() { return __TemuWaktuApp.installOrCheckDailyCronTrigger(); }",
      "function runDriveReconciliationCheck() { return __TemuWaktuApp.runDriveReconciliationCheck(); }",
      "function cleanupOrphanDriveFiles(opts) { return __TemuWaktuApp.cleanupOrphanDriveFiles(opts); }",
    ].join("\n"),
  },
});

copyFileSync(resolve("appsscript.json"), resolve(distDir, "appsscript.json"));
console.log("Apps Script build selesai -> dist/Code.js & dist/appsscript.json");
