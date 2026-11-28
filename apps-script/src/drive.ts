import type { ValidatedSpikeUpload } from "./core/envelope";

const ROOT_FOLDER_NAME = "Temu Waktu Gift";
const SPIKE_FOLDER_NAME = "_spike";
const MAX_SPIKE_FILES = 20;

function getOrCreateRootFolder(): GoogleAppsScript.Drive.Folder {
  const configuredId = (
    PropertiesService.getScriptProperties().getProperty(
      "DRIVE_ROOT_FOLDER_ID",
    ) ?? ""
  ).trim();

  if (configuredId) {
    return DriveApp.getFolderById(configuredId);
  }

  const existing = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next();
  }

  return DriveApp.createFolder(ROOT_FOLDER_NAME);
}

function getOrCreateSpikeFolder(): GoogleAppsScript.Drive.Folder {
  const root = getOrCreateRootFolder();
  const existing = root.getFoldersByName(SPIKE_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next();
  }
  return root.createFolder(SPIKE_FOLDER_NAME);
}

function countFilesInFolder(folder: GoogleAppsScript.Drive.Folder): number {
  let count = 0;
  const iter = folder.getFiles();
  while (iter.hasNext()) {
    iter.next();
    count += 1;
  }
  return count;
}

export interface SavedSpikePhoto {
  fileId: string;
  filename: string;
  mime: string;
  sizeBytes: number;
  thumbnailUrl: string;
}

export function saveSpikePhoto(input: ValidatedSpikeUpload): SavedSpikePhoto {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15_000)) {
    throw new Error("SERVER_BUSY");
  }

  try {
    const folder = getOrCreateSpikeFolder();
    if (countFilesInFolder(folder) >= MAX_SPIKE_FILES) {
      throw new Error(
        `RATE_LIMITED: Folder _spike sudah mencapai batas ${MAX_SPIKE_FILES} berkas. Jalankan spike_cleanup terlebih dahulu.`,
      );
    }

    const bytes = Utilities.base64Decode(input.dataBase64);
    const blob = Utilities.newBlob(bytes, input.mime, input.filename);
    const file = folder.createFile(blob);
    file.setSharing(
      DriveApp.Access.ANYONE_WITH_LINK,
      DriveApp.Permission.VIEW,
    );

    const fileId = file.getId();
    return {
      fileId,
      filename: file.getName(),
      mime: input.mime,
      sizeBytes: bytes.length,
      thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
    };
  } finally {
    lock.releaseLock();
  }
}

export interface CleanupSpikeResult {
  removedCount: number;
  failedIds: string[];
}

export function cleanupSpikeFiles(requestedIds?: string[]): CleanupSpikeResult {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15_000)) {
    throw new Error("SERVER_BUSY");
  }

  try {
    const folder = getOrCreateSpikeFolder();
    const spikeFileIds = new Set<string>();
    const iter = folder.getFiles();
    while (iter.hasNext()) {
      spikeFileIds.add(iter.next().getId());
    }

    const targets =
      requestedIds && requestedIds.length > 0
        ? requestedIds.filter((id) => spikeFileIds.has(id))
        : Array.from(spikeFileIds);

    let removedCount = 0;
    const failedIds: string[] = [];

    for (const fileId of targets) {
      try {
        if (!Drive || !Drive.Files || typeof Drive.Files.remove !== "function") {
          throw new Error("Drive Advanced Service v2 belum aktif.");
        }
        Drive.Files.remove(fileId);
        removedCount += 1;
      } catch {
        failedIds.push(fileId);
      }
    }

    return { removedCount, failedIds };
  } finally {
    lock.releaseLock();
  }
}
