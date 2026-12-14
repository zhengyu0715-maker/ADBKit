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
} from "@tabler/icons-react"
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'
import type { FileEntry } from '@/lib/types'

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
  return (
    <GlassDropdownMenu>
      <GlassDropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isBusy}
          aria-label={`Actions for ${file.name}`}
          className="flex size-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-background-muted)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] disabled:opacity-40"
        >
          <IconDotsVertical size={18} stroke={1.75} />
        </button>
      </GlassDropdownMenuTrigger>
      <GlassDropdownMenuContent align="end">
        <div className="border-b border-border/40 px-4 pb-2.5 pt-2">
          <p className="truncate text-[14px] font-bold tracking-tight text-[var(--color-text-primary)]">
            {file.name}
          </p>
          <p className="mt-0.5 truncate text-[14px] tabular text-[var(--color-text-secondary)]">
            {file.type === 'directory' ? 'Folder' : `${file.sizeHuman} · ${file.modifiedAt}`}
          </p>
        </div>
        {file.type === 'directory' && (
          <GlassDropdownMenuItem onSelect={() => onOpen(file)}>
            <IconFolderOpen />
            Open
          </GlassDropdownMenuItem>
        )}
        <GlassDropdownMenuItem onSelect={() => onPull(file)}>
          <IconDownload />
          Export to PC
        </GlassDropdownMenuItem>
        {file.type === 'directory' && (
          <>
            <GlassDropdownMenuItem onSelect={() => onPush(file)}>
              <IconCopy />
              Import files here
            </GlassDropdownMenuItem>
            <GlassDropdownMenuItem onSelect={() => onPushFolder(file)}>
              <IconFolderUp />
              Import folder here
            </GlassDropdownMenuItem>
            <GlassDropdownMenuItem onSelect={() => onGetSize(file)}>
              <IconDeviceUsb />
              <span className="flex w-full items-center gap-2">
                Get size
                <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">du</span>
              </span>
            </GlassDropdownMenuItem>
          </>
        )}
        <GlassDropdownMenuSeparator />
        <GlassDropdownMenuItem onSelect={() => onMove(file)}>
          <IconFolderDown />
          Move to…
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={() => onRename(file)}>
          <IconPencil />
          Rename
        </GlassDropdownMenuItem>
        <GlassDropdownMenuSeparator />
        <GlassDropdownMenuItem destructive onSelect={() => onDelete(file)}>
          <IconTrash />
          <span className="flex w-full items-center gap-2">
            Delete
            <span className="ml-auto text-[14px] opacity-70">permanent</span>
          </span>
        </GlassDropdownMenuItem>
      </GlassDropdownMenuContent>
    </GlassDropdownMenu>
  )
}