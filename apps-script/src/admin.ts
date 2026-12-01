import {
  gasRandomBytes,
  getAdminSecret,
  getHmacSecret,
  getOptionalSiteUrl,
} from "./auth";
import {
  type AdminActionDeps,
  type AdminRepository,
  approveOrder,
  createTestOrder,
  extendOrder,
  normalizeAdminEmail,
  permanentlyDeleteOrder,
  rejectOrder,
  resolveOrderCodeFromSheetSelection,
  toggleSuspendOrder,
} from "./core/admin-actions";
import {
  installOrCheckDailyCronTrigger,
  runDriveReconciliationCheck,
} from "./cron";
import { createDriveOrderStore } from "./drive";
import { createSheetsRepository } from "./sheets";

const MENU_TITLE = "Temu Waktu";

function readActiveAdminEmail(): string {
  try {
    if (
      typeof Session !== "undefined" &&
      typeof Session.getActiveUser === "function"
    ) {
      return normalizeAdminEmail(Session.getActiveUser().getEmail());
    }
  } catch {
    // Abaikan bila izin Session belum tersedia; fallback ke admin-unknown.
  }
  return "admin-unknown";
}

function createAdminDeps(): AdminActionDeps {
  return {
    repo: createSheetsRepository(),
    drive: createDriveOrderStore(),
    getHmacSecret,
    getAdminSecret,
    siteBaseUrl: getOptionalSiteUrl(),
    randomBytes: gasRandomBytes,
    adminEmail: readActiveAdminEmail(),
  };
}

function readSelectedOrderContext(
  ui: GoogleAppsScript.Base.Ui,
  repo: AdminRepository,
) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    ui.alert(
      MENU_TITLE,
      "Buka Google Sheet terlebih dahulu sebelum menjalankan aksi admin.",
      ui.ButtonSet.OK,
    );
    return null;
  }

  const sheet = ss.getActiveSheet();
  const range = sheet ? sheet.getActiveRange() : null;
  if (!sheet || !range) {
    ui.alert(
      MENU_TITLE,
      "Pilih baris data order terlebih dahulu di tab Orders, Gifts, atau Reports.",
      ui.ButtonSet.OK,
    );
    return null;
  }

  const sheetName = sheet.getName();
  const rowNumber = range.getRow();
  const colCount = Math.max(sheet.getLastColumn(), 2);
  const rowValues =
    rowNumber > 1
      ? (sheet.getRange(rowNumber, 1, 1, colCount).getValues()[0] ?? [])
      : [];

  const selection = resolveOrderCodeFromSheetSelection(
    sheetName,
    rowNumber,
    rowValues,
    repo,
  );
  if (!selection.ok) {
    ui.alert(MENU_TITLE, selection.message, ui.ButtonSet.OK);
    return null;
  }
  return selection;
}

/**
 * Membangun menu "Temu Waktu" di Google Sheets secara murni UI tanpa I/O atau layanan berizin khusus.
 */
export function onOpen(): void {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu(MENU_TITLE)
    .addItem("Setujui order terpilih", "adminApproveSelectedOrder")
    .addItem("Tolak order terpilih", "adminRejectSelectedOrder")
    .addItem("Perpanjang order terpilih", "adminExtendSelectedOrder")
    .addItem("Tangguhkan / Aktifkan kembali", "adminToggleSuspendSelectedOrder")
    .addItem(
      "Hapus permanen order terpilih",
      "adminPermanentlyDeleteSelectedOrder",
    )
    .addSeparator()
    .addItem("Buat kode pengujian", "adminCreateTestOrder")
    .addItem(
      "Pasang/Periksa Trigger Cron Harian",
      "adminInstallOrCheckDailyCronTrigger",
    )
    .addItem(
      "Rekonsiliasi File Drive Yatim",
      "adminRunDriveReconciliationCheck",
    )
    .addToUi();
}

export function adminApproveSelectedOrder(): void {
  const ui = SpreadsheetApp.getUi();
  const deps = createAdminDeps();
  const selection = readSelectedOrderContext(ui, deps.repo);
  if (!selection) {
    return;
  }

  const res = approveOrder(selection.orderCode, deps);
  if (!res.ok) {
    ui.alert("Gagal Menyetujui Order", res.message, ui.ButtonSet.OK);
    return;
  }

  const lines = [
    `Order ${res.data.orderCode} berhasil disetujui.`,
    `Public ID: ${res.data.publicId}`,
    `Aktif hingga: ${res.data.expiresAt}`,
  ];
  if (res.data.adminPreviewLink) {
    lines.push(`Tautan Preview Admin: ${res.data.adminPreviewLink}`);
  }
  ui.alert("Order Disetujui", lines.join("\n"), ui.ButtonSet.OK);
}

export function adminRejectSelectedOrder(): void {
  const ui = SpreadsheetApp.getUi();
  const deps = createAdminDeps();
  const selection = readSelectedOrderContext(ui, deps.repo);
  if (!selection) {
    return;
  }

  const promptRes = ui.prompt(
    "Tolak Order",
    `Masukkan alasan penolakan untuk order ${selection.orderCode} (wajib, maks 300 karakter):`,
    ui.ButtonSet.OK_CANCEL,
  );
  if (promptRes.getSelectedButton() !== ui.Button.OK) {
    return;
  }

  const reason = promptRes.getResponseText().trim();
  if (reason.length === 0) {
    ui.alert(
      "Batal Menolak Order",
      "Alasan penolakan wajib diisi.",
      ui.ButtonSet.OK,
    );
    return;
  }

  const res = rejectOrder(selection.orderCode, reason, deps);
  if (!res.ok) {
    ui.alert("Gagal Menolak Order", res.message, ui.ButtonSet.OK);
    return;
  }

  ui.alert("Order Ditolak", res.message, ui.ButtonSet.OK);
}

export function adminExtendSelectedOrder(): void {
  const ui = SpreadsheetApp.getUi();
  const deps = createAdminDeps();
  const selection = readSelectedOrderContext(ui, deps.repo);
  if (!selection) {
    return;
  }

  const promptRes = ui.prompt(
    "Perpanjang Masa Aktif",
    `Masukkan jumlah hari perpanjangan untuk order ${selection.orderCode} (1 - 3650 hari):`,
    ui.ButtonSet.OK_CANCEL,
  );
  if (promptRes.getSelectedButton() !== ui.Button.OK) {
    return;
  }

  const rawDays = promptRes.getResponseText().trim();
  if (!/^\d+$/.test(rawDays)) {
    ui.alert(
      "Input Tidak Valid",
      "Jumlah hari perpanjangan harus berupa bilangan bulat positif.",
      ui.ButtonSet.OK,
    );
    return;
  }

  const extraDays = Number.parseInt(rawDays, 10);
  const res = extendOrder(selection.orderCode, extraDays, deps);
  if (!res.ok) {
    ui.alert("Gagal Memperpanjang Order", res.message, ui.ButtonSet.OK);
    return;
  }

  ui.alert("Masa Aktif Diperpanjang", res.message, ui.ButtonSet.OK);
}

export function adminToggleSuspendSelectedOrder(): void {
  const ui = SpreadsheetApp.getUi();
  const deps = createAdminDeps();
  const selection = readSelectedOrderContext(ui, deps.repo);
  if (!selection) {
    return;
  }

  const opts =
    selection.sourceTab === "Reports"
      ? { forceSuspend: true, reportId: selection.reportId }
      : undefined;

  const res = toggleSuspendOrder(selection.orderCode, deps, opts);
  if (!res.ok) {
    ui.alert("Gagal Mengubah Status Gift", res.message, ui.ButtonSet.OK);
    return;
  }

  const statusText = res.data.isSuspended
    ? "Status Gift Dihentikan Sementara"
    : "Status Gift Diaktifkan Kembali";
  const detailLines = [res.message];
  if (res.data.reportId) {
    detailLines.push(
      res.data.reportResolved
        ? `Laporan ${res.data.reportId} ditandai selesai (resolved).`
        : `Laporan ${res.data.reportId} tidak ditemukan di tab Reports.`,
    );
  }
  ui.alert(statusText, detailLines.join("\n"), ui.ButtonSet.OK);
}

export function adminPermanentlyDeleteSelectedOrder(): void {
  const ui = SpreadsheetApp.getUi();
  const deps = createAdminDeps();
  const selection = readSelectedOrderContext(ui, deps.repo);
  if (!selection) {
    return;
  }

  const confirmBtn = ui.alert(
    "Konfirmasi Hapus Permanen",
    `Yakin ingin menghapus permanen order ${selection.orderCode}? Semua foto, bukti pembayaran, dan data pribadi akan dihapus permanen dan tidak dapat dipulihkan.`,
    ui.ButtonSet.YES_NO,
  );
  if (confirmBtn !== ui.Button.YES) {
    return;
  }

  const typedRes = ui.prompt(
    "Konfirmasi Akhir Hapus Permanen",
    `Ketik ulang Kode Order persis (${selection.orderCode}) untuk melanjutkan penghapusan permanen:`,
    ui.ButtonSet.OK_CANCEL,
  );
  if (typedRes.getSelectedButton() !== ui.Button.OK) {
    return;
  }

  const typedRaw = typedRes.getResponseText().trim();
  if (typedRaw.toUpperCase() !== selection.orderCode) {
    ui.alert(
      "Penghapusan Dibatalkan",
      `Kode Order yang diketik ("${typedRaw}") tidak cocok dengan ${selection.orderCode}.`,
      ui.ButtonSet.OK,
    );
    return;
  }

  const res = permanentlyDeleteOrder(selection.orderCode, deps);
  if (!res.ok) {
    ui.alert("Gagal Menghapus Permanen", res.message, ui.ButtonSet.OK);
    return;
  }

  ui.alert("Order Dihapus Permanen", res.message, ui.ButtonSet.OK);
}

export function adminCreateTestOrder(): void {
  const ui = SpreadsheetApp.getUi();
  const deps = createAdminDeps();
  const res = createTestOrder(deps);
  if (!res.ok) {
    ui.alert("Gagal Membuat Order Uji", res.message, ui.ButtonSet.OK);
    return;
  }

  const lines = [
    `Kode Order: ${res.data.orderCode}`,
    `Template: ${res.data.templateId}`,
    `Tautan Kelola: ${res.data.manageLink}`,
    `Tautan Preview Admin: ${res.data.adminPreviewLink || "(ADMIN_SECRET belum disetel)"}`,
    `Tautan Edit Admin: ${res.data.adminManageLink || "(ADMIN_SECRET belum disetel)"}`,
    `Draf berlaku hingga: ${res.data.draftExpiresAt}`,
  ];
  ui.alert("Order Uji Berhasil Dibuat", lines.join("\n"), ui.ButtonSet.OK);
}

export function adminInstallOrCheckDailyCronTrigger(): void {
  const ui = SpreadsheetApp.getUi();
  const res = installOrCheckDailyCronTrigger();
  const formattedHour = `${String(res.hour).padStart(2, "0")}:00`;

  let message: string;
  if (res.status === "created") {
    message = `Trigger cron harian (${res.handler}) berhasil dipasang untuk berjalan setiap hari pukul ${formattedHour}.`;
  } else if (res.status === "deduplicated") {
    message = `Ditemukan trigger duplikat untuk ${res.handler}. Duplikat telah dibersihkan sehingga tersisa ${res.triggerCount} trigger aktif (pukul ${formattedHour}).`;
  } else {
    message = `Trigger cron harian (${res.handler}) sudah terpasang (${res.triggerCount} trigger aktif, pukul ${formattedHour}).`;
  }

  ui.alert("Trigger Cron Harian", message, ui.ButtonSet.OK);
}

export function adminRunDriveReconciliationCheck(): void {
  const ui = SpreadsheetApp.getUi();
  const report = runDriveReconciliationCheck();
  const lines = [
    "Mode: Dry-run (pemeriksaan saja, tidak ada file atau folder yang dihapus).",
    `Total objek Drive dipindai: ${report.totalScanned}`,
    `Tereferensi oleh order non-deleted: ${report.referencedCount}`,
    `File yatim ditemukan: ${report.orphanFileCount}`,
    `Folder yatim ditemukan: ${report.orphanFolderCount}`,
  ];
  if (report.orphanFileCount > 0 || report.orphanFolderCount > 0) {
    lines.push(
      "Jalankan cleanupOrphanDriveFiles() dari editor Apps Script untuk membersihkan objek yatim.",
    );
  } else {
    lines.push("Tidak ada file atau folder yatim yang ditemukan.");
  }
  ui.alert("Rekonsiliasi File Drive Yatim", lines.join("\n"), ui.ButtonSet.OK);
}
