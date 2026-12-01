import type {
  OrderDriveStore,
  SaveOrderPhotoInput,
  SaveOrderPhotoResult,
  SavePaymentProofInput,
  SavePaymentProofResult,
} from "./core/order-handlers";

const ROOT_FOLDER_NAME = "Temu Waktu Gift";
const ORDERS_FOLDER_NAME = "orders";
const PAYMENT_PROOFS_FOLDER_NAME = "payment-proofs";

export function getOrCreateRootFolder(): GoogleAppsScript.Drive.Folder {
  const configuredId = (
    PropertiesService.getScriptProperties().getProperty(
      "DRIVE_ROOT_FOLDER_ID",
    ) ?? ""
  ).trim();

  if (configuredId) {
    return DriveApp.getFolderById(configuredId);
  }

  const existing = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  while (existing.hasNext()) {
    const candidate = existing.next();
    if (typeof candidate.isTrashed !== "function" || !candidate.isTrashed()) {
      return candidate;
    }
  }

  return DriveApp.createFolder(ROOT_FOLDER_NAME);
}

function getOrCreateChildFolder(
  parent: GoogleAppsScript.Drive.Folder,
  name: string,
): GoogleAppsScript.Drive.Folder {
  const existing = parent.getFoldersByName(name);
  while (existing.hasNext()) {
    const candidate = existing.next();
    if (typeof candidate.isTrashed !== "function" || !candidate.isTrashed()) {
      return candidate;
    }
  }
  return parent.createFolder(name);
}

/**
 * GAS Utilities.newBlob(Byte[], ...) mengharapkan array byte bertanda Java (-128..127).
 */
function toSignedByteArray(bytes: Uint8Array): number[] {
  const out = new Array<number>(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    out[i] = b > 127 ? b - 256 : b;
  }
  return out;
}

function resolveOrderPhotoFolder(
  orderCode: string,
  existingFolderId?: string,
): GoogleAppsScript.Drive.Folder {
  const cleanId =
    typeof existingFolderId === "string" ? existingFolderId.trim() : "";
  if (cleanId.length > 0) {
    try {
      const folder = DriveApp.getFolderById(cleanId);
      if (typeof folder.isTrashed !== "function" || !folder.isTrashed()) {
        return folder;
      }
    } catch {
      // Jatuh kembali ke pencarian/pembuatan folder orders/<orderCode>.
    }
  }

  const root = getOrCreateRootFolder();
  const ordersFolder = getOrCreateChildFolder(root, ORDERS_FOLDER_NAME);
  return getOrCreateChildFolder(ordersFolder, orderCode);
}

function isDriveNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b404\b|not\s*found|notFound/i.test(msg);
}

export function createDriveOrderStore(): OrderDriveStore {
  return {
    saveOrderPhoto(input: SaveOrderPhotoInput): SaveOrderPhotoResult {
      const orderFolder = resolveOrderPhotoFolder(
        input.orderCode,
        input.existingFolderId,
      );
      orderFolder.setSharing(
        DriveApp.Access.ANYONE_WITH_LINK,
        DriveApp.Permission.VIEW,
      );

      const blob = Utilities.newBlob(
        toSignedByteArray(input.bytes),
        input.mime,
        input.filename,
      );
      const file = orderFolder.createFile(blob);
      file.setSharing(
        DriveApp.Access.ANYONE_WITH_LINK,
        DriveApp.Permission.VIEW,
      );

      return {
        driveFileId: file.getId(),
        folderId: orderFolder.getId(),
      };
    },

    savePaymentProof(input: SavePaymentProofInput): SavePaymentProofResult {
      const root = getOrCreateRootFolder();
      const proofsFolder = getOrCreateChildFolder(
        root,
        PAYMENT_PROOFS_FOLDER_NAME,
      );
      proofsFolder.setSharing(
        DriveApp.Access.PRIVATE,
        DriveApp.Permission.NONE,
      );

      const blob = Utilities.newBlob(
        toSignedByteArray(input.bytes),
        input.mime,
        input.filename,
      );
      const file = proofsFolder.createFile(blob);
      file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);

      return {
        driveFileId: file.getId(),
      };
    },

    removeFilePermanently(driveFileId: string): void {
      const cleanId =
        typeof driveFileId === "string" ? driveFileId.trim() : "";
      if (cleanId.length === 0) {
        return;
      }

      if (
        typeof Drive === "undefined" ||
        !Drive ||
        !Drive.Files ||
        typeof Drive.Files.remove !== "function"
      ) {
        throw new Error("Drive Advanced Service belum aktif.");
      }

      try {
        Drive.Files.remove(cleanId);
      } catch (err) {
        if (isDriveNotFoundError(err)) {
          return;
        }
        throw err;
      }
    },
  };
}
