import type { ReactNode } from 'react'
import {
  IconFolderOpen,
  IconDownload,
  IconPencil,
  IconTrash,
  IconFolderDown,
  IconFolderUp,
  IconCopy,
  IconDeviceUsb,
  IconClipboard,
} from "@tabler/icons-react"
import { MenuContextTrigger } from '@ui-sdk/react/menu'
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuItem,
  GlassMenuLabel,
  GlassMenuSeparator,
} from '@/components/liquid-glass/glass-menu'
import type { FileEntry } from '@/lib/types'
import { copyFullPath } from '@/lib/copyPath'
import { useT } from '@/lib/i18n'

interface FileContextMenuProps {
  file: FileEntry
  /** A busy row gets no menu (and no native browser menu either;
   *  the app suppresses that globally, 2026-12-12). */
  isBusy: boolean
  onOpen: (file: FileEntry) => void
  onPull: (file: FileEntry) => void
  onPush: (file: FileEntry) => void
  onPushFolder: (file: FileEntry) => void
  onMove: (file: FileEntry) => void
  onRename: (file: FileEntry) => void
  onDelete: (file: FileEntry) => void
  onGetSize: (file: FileEntry) => void
  children: ReactNode
}

// The row's right-click menu. Its items are exactly the row's existing
// actions (the same set, order and labels as the row's ⋮ menu in
// FileActions): nothing added, nothing dropped. A directory shows its
// directory-only actions; a file does not.
export function FileContextMenu({
  file,
  isBusy,
  onOpen,
  onPull,
  onPush,
  onPushFolder,
  onMove,
  onRename,
  onDelete,
  onGetSize,
  children,
}: FileContextMenuProps) {
  const tr = useT()
  return (
    <GlassMenu>
      <MenuContextTrigger disabled={isBusy}>{children}</MenuContextTrigger>
      <GlassMenuContent side="bottom" align="start">
        <GlassMenuGroup>
          <GlassMenuLabel className="truncate">{file.name}</GlassMenuLabel>
        </GlassMenuGroup>
        {file.type === 'directory' && (
          <GlassMenuItem onSelect={() => onOpen(file)}>
            <IconFolderOpen />
            {tr('files.open')}
          </GlassMenuItem>
        )}
        <GlassMenuItem onSelect={() => onPull(file)}>
          <IconDownload />
          {tr('files.exportToPc')}
        </GlassMenuItem>
        {file.type === 'directory' && (
          <>
            <GlassMenuItem onSelect={() => onPush(file)}>
              <IconCopy />
              {tr('files.importFilesHere')}
            </GlassMenuItem>
            <GlassMenuItem onSelect={() => onPushFolder(file)}>
              <IconFolderUp />
              {tr('files.importFolderHere')}
            </GlassMenuItem>
            <GlassMenuItem onSelect={() => onGetSize(file)}>
              <IconDeviceUsb />
              <span className="flex w-full items-center gap-2">
                {tr('files.getSize')}
                <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">du</span>
              </span>
            </GlassMenuItem>
          </>
        )}
        <GlassMenuItem onSelect={() => void copyFullPath(file)}>
          <IconClipboard />
          {tr('files.copyFullPath')}
        </GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuItem onSelect={() => onMove(file)}>
          <IconFolderDown />
          {tr('files.moveTo')}
        </GlassMenuItem>
        <GlassMenuItem onSelect={() => onRename(file)}>
          <IconPencil />
          {tr('files.rename')}
        </GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuItem destructive onSelect={() => onDelete(file)}>
          <IconTrash />
          <span className="flex w-full items-center gap-2">
            {tr('files.delete')}
            <span className="ml-auto text-[14px] opacity-70">{tr('files.permanent')}</span>
          </span>
        </GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
  )
}
