const ROOT_FOLDER_NAME = "Temu Waktu Gift";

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
  if (existing.hasNext()) {
    return existing.next();
  }

  return DriveApp.createFolder(ROOT_FOLDER_NAME);
}
