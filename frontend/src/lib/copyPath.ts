import type { FileEntry } from '@/lib/types'
import { toast } from '@/lib/toast'

export async function copyFullPath(file: FileEntry): Promise<void> {
  try {
    await navigator.clipboard.writeText(file.path)
    toast.success('Full path copied', { description: file.path })
  } catch {
    toast.error('Could not copy path', { description: file.path })
  }
}
