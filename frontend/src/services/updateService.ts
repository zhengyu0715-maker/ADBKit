import {
  CheckForUpdate,
  DownloadAndInstallUpdate,
} from '../../bindings/ADBKit/internal/app/app'
import type { UpdateInfo } from '../../bindings/ADBKit/internal/app/models'

// Online update (F3): installer version only, manual check only. The Go
// side asks GitHub for the latest release; the panel below shows the
// result and, on the user's click, downloads, verifies and installs it.
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  return (await CheckForUpdate()) as UpdateInfo | null
}

export async function downloadAndInstallUpdate(
  downloadURL: string,
  expectedSize: number,
): Promise<void> {
  await DownloadAndInstallUpdate(downloadURL, expectedSize)
}
