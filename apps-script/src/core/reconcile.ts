import type { AdminRepository } from "./admin-actions";
import type { AssetFullRecord, OrderFullRecord } from "./handlers";
import type { OrderDriveStore } from "./order-handlers";

export const DEFAULT_RECONCILE_MAX_DURATION_MS = 270_000;
export const DEFAULT_RECONCILE_BATCH_LIMIT = 50;

/**
 * Nama folder inti Drive (huruf kecil) yang tidak boleh pernah dihapus oleh rekonsiliasi.
 */
export const PROTECTED_ROOT_FOLDER_NAMES: ReadonlySet<string> = new Set([
  "temu waktu gift",
  "orders",
  "payment-proofs",
]);

export type DriveInventoryArea =
  | "order_photo"
  | "order_folder"
  | "payment_proof";

export interface DriveInventoryEntry {
  driveFileId: string;
  name: string;
  area: DriveInventoryArea;
  orderCodeHint?: string;
  parentFolderId?: string;
}

export interface ReconciliationDiff {
  totalScanned: number;
  referencedCount: number;
  orphanFiles: DriveInventoryEntry[];
  orphanFolders: DriveInventoryEntry[];
}

export interface FindOrphanDriveEntriesInput {
  driveEntries: readonly DriveInventoryEntry[];
  orders: readonly OrderFullRecord[];
  assets: readonly AssetFullRecord[];
  protectedFolderIds?: readonly string[] | ReadonlySet<string>;
}

export interface ReconcileDriveDeps {
  repo: Pick<
    AdminRepository,
    "listAllOrders" | "listAllAssets" | "appendAuditEntry"
  >;
  drive: Pick<OrderDriveStore, "removeFilePermanently">;
  listDriveInventory: () => DriveInventoryEntry[];
  protectedFolderIds?: readonly string[] | ReadonlySet<string>;
  adminEmail?: string;
  nowMs?: () => number;
}

export interface ReconcileDriveOptions {
  dryRun: boolean;
  maxDurationMs?: number;
  batchLimit?: number;
}

export interface ReconcileDriveError {
  driveFileId: string;
  name: string;
  area: DriveInventoryArea;
  message: string;
}

export interface ReconcileDriveReport {
  ok: boolean;
  dryRun: boolean;
  totalScanned: number;
  referencedCount: number;
  orphanFileCount: number;
  orphanFolderCount: number;
  deletedFileCount: number;
  deletedFolderCount: number;
  stoppedEarly: boolean;
  orphanFiles: DriveInventoryEntry[];
  orphanFolders: DriveInventoryEntry[];
  errors: ReconcileDriveError[];
  durationMs: number;
  timestamp: string;
}

function toProtectedIdSet(
  raw?: readonly string[] | ReadonlySet<string>,
): Set<string> {
  const out = new Set<string>();
  if (!raw) {
    return out;
  }
  for (const id of raw) {
    if (typeof id === "string") {
      const trimmed = id.trim();
      if (trimmed.length > 0) {
        out.add(trimmed);
      }
    }
  }
  return out;
}

function resolveNowMs(deps: Pick<ReconcileDriveDeps, "nowMs">): number {
  return deps.nowMs ? deps.nowMs() : Date.now();
}

function resolveBatchLimit(raw?: number): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  return DEFAULT_RECONCILE_BATCH_LIMIT;
}

function resolveMaxDurationMs(raw?: number): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return raw;
  }
  return DEFAULT_RECONCILE_MAX_DURATION_MS;
}

function resolveActorEmail(raw?: string): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }
  return "system-reconcile";
}

/**
 * Mengembalikan true bila entri Drive merupakan folder inti atau ID folder terproteksi
 * yang tidak boleh pernah ditargetkan sebagai objek yatim.
 */
export function isProtectedDriveEntry(
  entry: DriveInventoryEntry,
  protectedFolderIds?: ReadonlySet<string>,
): boolean {
  const id =
    typeof entry.driveFileId === "string" ? entry.driveFileId.trim() : "";
  if (id.length === 0) {
    return true;
  }
  if (protectedFolderIds && protectedFolderIds.has(id)) {
    return true;
  }
  if (entry.area === "order_folder") {
    const normalizedName =
      typeof entry.name === "string" ? entry.name.trim().toLowerCase() : "";
    if (PROTECTED_ROOT_FOLDER_NAMES.has(normalizedName)) {
      return true;
    }
  }
  return false;
}

/**
 * Membandingkan inventaris Drive terhadap data `Orders` dan `Assets` non-`deleted`
 * untuk mengidentifikasi file serta folder Drive yatim secara aman.
 */
export function findOrphanDriveEntries(
  input: FindOrphanDriveEntriesInput,
): ReconciliationDiff {
  const protectedIdSet = toProtectedIdSet(input.protectedFolderIds);
  const nonDeletedOrderCodes = new Set<string>();
  const referencedFolderIds = new Set<string>();
  const referencedFileIds = new Set<string>();

  for (const order of input.orders) {
    const status =
      typeof order.status === "string"
        ? order.status.trim().toLowerCase()
        : "";
    if (status === "deleted") {
      continue;
    }

    const code =
      typeof order.orderCode === "string"
        ? order.orderCode.trim().toUpperCase()
        : "";
    if (code.length > 0) {
      nonDeletedOrderCodes.add(code);
    }

    const folderId =
      typeof order.driveFolderId === "string" ? order.driveFolderId.trim() : "";
    if (folderId.length > 0) {
      referencedFolderIds.add(folderId);
    }

    const proofId =
      typeof order.paymentProofFileId === "string"
        ? order.paymentProofFileId.trim()
        : "";
    if (proofId.length > 0) {
      referencedFileIds.add(proofId);
    }
  }

  for (const asset of input.assets) {
    const orderCode =
      typeof asset.orderCode === "string"
        ? asset.orderCode.trim().toUpperCase()
        : "";
    if (!nonDeletedOrderCodes.has(orderCode)) {
      continue;
    }

    const fileId =
      typeof asset.driveFileId === "string" ? asset.driveFileId.trim() : "";
    if (fileId.length > 0) {
      referencedFileIds.add(fileId);
    }
  }

  let referencedCount = 0;
  const orphanFiles: DriveInventoryEntry[] = [];
  const orphanFolders: DriveInventoryEntry[] = [];
  const referencedPhotoParentFolderIds = new Set<string>();
  const referencedPhotoOrderHints = new Set<string>();
  const folderEntries: DriveInventoryEntry[] = [];

  for (const entry of input.driveEntries) {
    if (isProtectedDriveEntry(entry, protectedIdSet)) {
      continue;
    }

    if (entry.area === "order_folder") {
      folderEntries.push(entry);
      continue;
    }

    const id = entry.driveFileId.trim();
    if (referencedFileIds.has(id)) {
      referencedCount += 1;
      if (entry.area === "order_photo") {
        const parentId =
          typeof entry.parentFolderId === "string"
            ? entry.parentFolderId.trim()
            : "";
        if (parentId.length > 0) {
          referencedPhotoParentFolderIds.add(parentId);
        }
        const hint =
          typeof entry.orderCodeHint === "string"
            ? entry.orderCodeHint.trim().toUpperCase()
            : "";
        if (hint.length > 0) {
          referencedPhotoOrderHints.add(hint);
        }
      }
    } else {
      orphanFiles.push(entry);
    }
  }

  for (const entry of folderEntries) {
    const id = entry.driveFileId.trim();
    const folderHint =
      typeof entry.orderCodeHint === "string"
        ? entry.orderCodeHint.trim().toUpperCase()
        : "";
    const isReferencedFolder =
      referencedFolderIds.has(id) ||
      (folderHint.length > 0 && nonDeletedOrderCodes.has(folderHint)) ||
      referencedPhotoParentFolderIds.has(id) ||
      (folderHint.length > 0 && referencedPhotoOrderHints.has(folderHint));

    if (isReferencedFolder) {
      referencedCount += 1;
    } else {
      orphanFolders.push(entry);
    }
  }

  return {
    totalScanned: input.driveEntries.length,
    referencedCount,
    orphanFiles,
    orphanFolders,
  };
}

/**
 * Menjalankan rekonsiliasi file & folder Drive yatim dalam mode `dryRun` (inspeksi)
 * atau pembersihan berbatch (`dryRun: false`) yang menghapus file dulu sebelum folder.
 */
export function reconcileOrphanDriveFilesCore(
  deps: ReconcileDriveDeps,
  opts: ReconcileDriveOptions,
): ReconcileDriveReport {
  const startMs = resolveNowMs(deps);
  const dryRun = Boolean(opts.dryRun);
  const batchLimit = resolveBatchLimit(opts.batchLimit);
  const maxDurationMs = resolveMaxDurationMs(opts.maxDurationMs);
  const protectedIdSet = toProtectedIdSet(deps.protectedFolderIds);

  const orders = deps.repo.listAllOrders();
  const assets = deps.repo.listAllAssets();
  const driveEntries = deps.listDriveInventory();

  const diff = findOrphanDriveEntries({
    driveEntries,
    orders,
    assets,
    protectedFolderIds: protectedIdSet,
  });

  let deletedFileCount = 0;
  let deletedFolderCount = 0;
  let stoppedEarly = false;
  const errors: ReconcileDriveError[] = [];

  if (!dryRun) {
    const queue: DriveInventoryEntry[] = [
      ...diff.orphanFiles,
      ...diff.orphanFolders,
    ];
    const seenIds = new Set<string>();
    const failedParentFolderIds = new Set<string>();
    const failedOrderCodeHints = new Set<string>();
    let attempted = 0;

    for (const entry of queue) {
      if (isProtectedDriveEntry(entry, protectedIdSet)) {
        continue;
      }

      const id = entry.driveFileId.trim();
      if (seenIds.has(id)) {
        continue;
      }

      if (entry.area === "order_folder") {
        const folderHint =
          typeof entry.orderCodeHint === "string"
            ? entry.orderCodeHint.trim().toUpperCase()
            : "";
        if (
          failedParentFolderIds.has(id) ||
          (folderHint.length > 0 && failedOrderCodeHints.has(folderHint))
        ) {
          continue;
        }
      }

      if (attempted >= batchLimit) {
        stoppedEarly = true;
        break;
      }

      const currentNowMs = resolveNowMs(deps);
      if (currentNowMs - startMs >= maxDurationMs) {
        stoppedEarly = true;
        break;
      }

      seenIds.add(id);
      attempted += 1;

      try {
        deps.drive.removeFilePermanently(id);
        if (entry.area === "order_folder") {
          deletedFolderCount += 1;
        } else {
          deletedFileCount += 1;
        }
      } catch (err) {
        if (entry.area !== "order_folder") {
          const parentId =
            typeof entry.parentFolderId === "string"
              ? entry.parentFolderId.trim()
              : "";
          if (parentId.length > 0) {
            failedParentFolderIds.add(parentId);
          }
          const hint =
            typeof entry.orderCodeHint === "string"
              ? entry.orderCodeHint.trim().toUpperCase()
              : "";
          if (hint.length > 0) {
            failedOrderCodeHints.add(hint);
          }
        }
        errors.push({
          driveFileId: id,
          name: entry.name,
          area: entry.area,
          message:
            err instanceof Error
              ? err.message
              : String(err ?? "Gagal menghapus objek Drive yatim."),
        });
      }
    }
  }

  const endMs = resolveNowMs(deps);
  const durationMs = Math.max(0, endMs - startMs);
  const timestamp = new Date(endMs).toISOString();

  const report: ReconcileDriveReport = {
    ok: errors.length === 0,
    dryRun,
    totalScanned: diff.totalScanned,
    referencedCount: diff.referencedCount,
    orphanFileCount: diff.orphanFiles.length,
    orphanFolderCount: diff.orphanFolders.length,
    deletedFileCount,
    deletedFolderCount,
    stoppedEarly,
    orphanFiles: diff.orphanFiles,
    orphanFolders: diff.orphanFolders,
    errors,
    durationMs,
    timestamp,
  };

  deps.repo.appendAuditEntry({
    timestamp,
    adminEmail: resolveActorEmail(deps.adminEmail),
    action: dryRun ? "RECONCILE_DRIVE_DRY_RUN" : "RECONCILE_DRIVE_CLEANUP",
    orderCode: "",
    detail: JSON.stringify({
      ok: report.ok,
      dryRun,
      totalScanned: report.totalScanned,
      referencedCount: report.referencedCount,
      orphanFileCount: report.orphanFileCount,
      orphanFolderCount: report.orphanFolderCount,
      deletedFileCount,
      deletedFolderCount,
      stoppedEarly,
      errorCount: errors.length,
      errors: errors.slice(0, 10),
      sampleOrphanFileIds: diff.orphanFiles
        .slice(0, 10)
        .map((e) => e.driveFileId),
      sampleOrphanFolderIds: diff.orphanFolders
        .slice(0, 10)
        .map((e) => e.driveFileId),
      durationMs,
      ...(dryRun ? {} : { batchLimit }),
    }),
  });

  return report;
}
