import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { IconChevronLeft, IconChevronRight, IconPhoto, IconX } from '@tabler/icons-react'
import type { FileEntry } from '@/lib/types'
import { readImagePreview } from '@/services/fileService'
import { loadThumbnail } from '@/lib/thumbnailLoader'
import { useT } from '@/lib/i18n'

interface ImagePreviewDialogProps {
  /** Previewable images in the current directory, in list order. */
  images: FileEntry[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}

// Preview window (v3.6.0). Spec constraints from the checklist:
// contain-fit (whole image, aspect preserved, never cropped/stretched),
// bounded inside the app window with margin, small images not upscaled
// past natural size, Esc/arrows keyboard, explicit close button, neutral
// backdrop for transparent PNGs, loading placeholder and icon fallback.
export function ImagePreviewDialog({ images, index, onIndexChange, onClose }: ImagePreviewDialogProps) {
  const tr = useT()
  const file = images[index]
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const step = useCallback(
    (delta: number) => {
      if (images.length === 0) return
      onIndexChange((index + delta + images.length) % images.length)
    },
    [images.length, index, onIndexChange],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'ArrowRight') step(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, step])

  useEffect(() => {
    if (!file) return
    let alive = true
    setUrl(null)
    setFailed(null)
    // Progressive: thumbnail first (usually cached), then the bounded
    // full preview replaces it.
    loadThumbnail(file.path)
      .then((u) => {
        if (alive) setUrl((prev) => prev ?? u)
      })
      .catch(() => {})
    readImagePreview(file.path, 1600)
      .then((u) => {
        if (alive) setUrl(u)
      })
      .catch((e: unknown) => {
        // Surface the backend error detail (v3.6.1): a bare "could not
        // load" made the v3.6.0 read-path failure undiagnosable.
        if (alive) setFailed(e instanceof Error ? e.message : String(e))
      })
    return () => {
      alive = false
    }
  }, [file])

  if (!file) return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('files.previewFile', { name: file.name })}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[var(--color-background-card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-3">
          <p className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--color-text-primary)]">
            {file.name}
          </p>
          <span className="shrink-0 text-[13px] tabular text-[var(--color-text-secondary)]">
            {index + 1} / {images.length}
          </span>
          <button
            type="button"
            aria-label={tr('files.closePreview')}
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-background-muted)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
          >
            <IconX size={18} stroke={2} />
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-[var(--color-background-muted)]">
          {failed ? (
            <div className="flex max-w-lg flex-col items-center gap-2 px-6 py-16 text-center text-[var(--color-text-secondary)]">
              <IconPhoto size={40} stroke={1.5} />
              <p className="text-[14px]">{tr('files.couldNotLoadImage')}</p>
              {failed && <p className="text-[12px] break-words">{failed}</p>}
            </div>
          ) : url ? (
            <img
              src={url}
              alt={file.name}
              className="max-h-[calc(100vh-12rem)] w-auto max-w-full object-contain"
              style={{ maxWidth: 'min(100%, max-content)' }}
            />
          ) : (
            <div className="flex items-center justify-center py-16" aria-label={tr('files.loadingPreview')}>
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none" />
            </div>
          )}

          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label={tr('files.previousImage')}
                onClick={() => step(-1)}
                className="absolute left-3 flex size-10 items-center justify-center rounded-full bg-[var(--color-background-card)]/90 text-[var(--color-text-primary)] shadow transition-colors hover:bg-[var(--color-background-card)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
              >
                <IconChevronLeft size={20} stroke={2} />
              </button>
              <button
                type="button"
                aria-label={tr('files.nextImage')}
                onClick={() => step(1)}
                className="absolute right-3 flex size-10 items-center justify-center rounded-full bg-[var(--color-background-card)]/90 text-[var(--color-text-primary)] shadow transition-colors hover:bg-[var(--color-background-card)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
              >
                <IconChevronRight size={20} stroke={2} />
              </button>
            </>
          )}
        </div>

        <p className="truncate px-5 py-2.5 text-[13px] text-[var(--color-text-secondary)]">
          {file.path} · {file.sizeHuman}
        </p>
      </div>
    </div>,
    document.body,
  )
}
