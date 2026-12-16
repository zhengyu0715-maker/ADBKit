import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  IconDotsVertical,
  IconFolderOpen,
  IconDownload,
  IconPencil,
  IconTrash,
  IconDeviceUsb,
  IconFolderDown,
  IconFolderUp,
  IconCopy,
  IconClipboard,
} from '@tabler/icons-react'
import type { FileEntry } from '@/lib/types'
import { copyFullPath } from '@/lib/copyPath'
import { useT } from '@/lib/i18n'

interface FileActionsProps {
  file: FileEntry
  isBusy: boolean
  onOpen: (file: FileEntry) => void
  onPull: (file: FileEntry) => void
  onPush: (file: FileEntry) => void
  onPushFolder: (file: FileEntry) => void
  onRename: (file: FileEntry) => void
  onMove: (file: FileEntry) => void
  onDelete: (file: FileEntry) => void
  onGetSize: (file: FileEntry) => void
}

// Row ⋮ menu (v3.6.0 fix): the glass dropdown opened in the DOM but was
// invisible in the real WebView2 window inside the virtualized,
// overflow-auto file table (positioning/clipping/glass surface). This
// menu renders through a portal to document.body with fixed positioning
// from the button rect and a solid surface, so nothing in the table can
// clip or hide it. Same items/order as before, plus Copy full path.
export function FileActions({
  file,
  isBusy,
  onOpen,
  onPull,
  onPush,
  onPushFolder,
  onRename,
  onMove,
  onDelete,
  onGetSize,
}: FileActionsProps) {
  const tr = useT()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])

  const toggle = () => {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      const menuHeight = file.type === 'directory' ? 430 : 300
      const top = rect.bottom + menuHeight > window.innerHeight
        ? Math.max(8, rect.top - menuHeight)
        : rect.bottom + 6
      setPos({ top, right: Math.max(8, window.innerWidth - rect.right) })
    }
    setOpen((v) => !v)
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(e.target as Node)
      ) {
        close()
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close])

  const run = (fn: (file: FileEntry) => void) => () => {
    close()
    fn(file)
  }

  const item = (
    label: ReactNode,
    icon: ReactNode,
    onClick: () => void,
    destructive = false,
  ) => (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex h-10 w-full items-center gap-2.5 rounded-2xl px-3.5 text-left text-[15px] font-medium whitespace-nowrap outline-none transition-colors hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] [&_svg]:size-4 [&_svg]:shrink-0 ${
        destructive
          ? 'text-red-600 dark:text-red-400'
          : 'text-[var(--color-text-primary)]'
      }`}
    >
      {icon}
      {label}
    </button>
  )

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={isBusy}
        aria-label={tr('files.actionsFor', { name: file.name })}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className="flex size-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-background-muted)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] disabled:opacity-40"
      >
        <IconDotsVertical size={18} stroke={1.75} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={tr('files.actionsFor', { name: file.name })}
            style={{ top: pos.top, right: pos.right }}
            className="fixed z-50 min-w-56 rounded-3xl border border-border/60 bg-[var(--color-background-card)] p-1.5 shadow-2xl"
          >
            <div className="border-b border-border/40 px-4 pb-2.5 pt-2">
              <p className="truncate text-[14px] font-bold tracking-tight text-[var(--color-text-primary)]">
                {file.name}
              </p>
              <p className="mt-0.5 truncate text-[14px] tabular text-[var(--color-text-secondary)]">
                {file.type === 'directory' ? tr('files.folder') : `${file.sizeHuman} · ${file.modifiedAt}`}
              </p>
            </div>
            {file.type === 'directory' && item(tr('files.open'), <IconFolderOpen />, run(onOpen))}
            {item(tr('files.exportToPc'), <IconDownload />, run(onPull))}
            {file.type === 'directory' && (
              <>
                {item(tr('files.importFilesHere'), <IconCopy />, run(onPush))}
                {item(tr('files.importFolderHere'), <IconFolderUp />, run(onPushFolder))}
                {item(
                  <span className="flex w-full items-center gap-2">
                    {tr('files.getSize')}
                    <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">du</span>
                  </span>,
                  <IconDeviceUsb />,
                  run(onGetSize),
                )}
              </>
            )}
            {item(tr('files.copyFullPath'), <IconClipboard />, () => {
              close()
              void copyFullPath(file)
            })}
            <div className="mx-3.5 my-1 h-px bg-current/15" />
            {item(tr('files.moveTo'), <IconFolderDown />, run(onMove))}
            {item(tr('files.rename'), <IconPencil />, run(onRename))}
            <div className="mx-3.5 my-1 h-px bg-current/15" />
            {item(
              <span className="flex w-full items-center gap-2">
                {tr('files.delete')}
                <span className="ml-auto text-[14px] opacity-70">{tr('files.permanent')}</span>
              </span>,
              <IconTrash />,
              run(onDelete),
              true,
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
