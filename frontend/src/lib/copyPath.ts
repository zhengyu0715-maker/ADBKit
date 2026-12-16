import type { FileEntry } from '@/lib/types'
import { toast } from '@/lib/toast'
import { t } from '@/lib/i18n'

export async function copyFullPath(file: FileEntry): Promise<void> {
  try {
    await navigator.clipboard.writeText(file.path)
    toast.success(t('files.toastPathCopied'), { description: file.path })
  } catch {
    toast.error(t('files.toastPathCopyFailed'), { description: file.path })
  }
}
