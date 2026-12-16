import { useState } from 'react'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import type { FileEntry } from '@/lib/types'
import { DIALOG_CONFIRM_CLASS } from '@/lib/glass'
import { useT } from '@/lib/i18n'

interface FileActionDialogsProps {
  dialogTargetFile: FileEntry | null
  selectedCount: number

  isPullDialogOpen: boolean
  isPushDialogOpen: boolean
  isRenameDialogOpen: boolean
  isDeleteDialogOpen: boolean
  isNewFolderDialogOpen: boolean
  isMoveDialogOpen: boolean
  isBatchPullDialogOpen: boolean
  isBatchDeleteDialogOpen: boolean

  setIsPullDialogOpen: (open: boolean) => void
  setIsPushDialogOpen: (open: boolean) => void
  setIsRenameDialogOpen: (open: boolean) => void
  setIsDeleteDialogOpen: (open: boolean) => void
  setIsNewFolderDialogOpen: (open: boolean) => void
  setIsMoveDialogOpen: (open: boolean) => void
  setIsBatchPullDialogOpen: (open: boolean) => void
  setIsBatchDeleteDialogOpen: (open: boolean) => void

  onPullConfirm: (localPath: string) => Promise<void>
  onPushConfirm: (localPath: string) => void
  onRenameConfirm: (newName: string) => void
  onDeleteConfirm: () => void
  onNewFolderConfirm: (folderName: string) => void
  onMoveConfirm: (destinationDir: string) => void
  onBatchPullConfirm: (localDir: string) => void
  onBatchDeleteConfirm: () => void

  chooseLocalFile: () => Promise<string>
  chooseLocalSaveFile: (defaultFilename: string) => Promise<string>
  chooseLocalDirectory: () => Promise<string>
}

// GlassDialogClose closes on click, but the original Dialog / AlertDialog
// buttons did not auto-close: the parent only closes on success. A close
// requested by an action button (value="confirm") is cancelled here; the
// action handler closes the dialog itself when it succeeds. Cancel / Escape /
// outside press still close normally.
function guardActionClose(onOpenChange: (open: boolean) => void) {
  return (open: boolean, details: { returnValue?: string; cancel: () => void }) => {
    if (!open && details?.returnValue === 'confirm') {
      details.cancel()
      return
    }
    onOpenChange(open)
  }
}

export function FileActionDialogs({
  dialogTargetFile,
  selectedCount,
  isPullDialogOpen,
  isPushDialogOpen,
  isRenameDialogOpen,
  isDeleteDialogOpen,
  isNewFolderDialogOpen,
  isMoveDialogOpen,
  isBatchPullDialogOpen,
  isBatchDeleteDialogOpen,
  setIsPullDialogOpen,
  setIsPushDialogOpen,
  setIsRenameDialogOpen,
  setIsDeleteDialogOpen,
  setIsNewFolderDialogOpen,
  setIsMoveDialogOpen,
  setIsBatchPullDialogOpen,
  setIsBatchDeleteDialogOpen,
  onPullConfirm,
  onPushConfirm,
  onRenameConfirm,
  onDeleteConfirm,
  onNewFolderConfirm,
  onMoveConfirm,
  onBatchPullConfirm,
  onBatchDeleteConfirm,
  chooseLocalFile,
  chooseLocalSaveFile,
  chooseLocalDirectory,
}: FileActionDialogsProps) {
  const tr = useT()
  const [renameValue, setRenameValue] = useState('')
  const [folderName, setFolderName] = useState('')
  const [moveValue, setMoveValue] = useState('')

  return (
    <>
      <GlassDialog open={isPullDialogOpen} onOpenChange={guardActionClose(setIsPullDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.exportFile')}</GlassDialogTitle>
          <GlassDialogDescription>{tr('files.exportFileDesc')}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsPullDialogOpen(false)}>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" onClick={async () => {
              const path = await chooseLocalSaveFile(dialogTargetFile?.name ?? 'exported-file')
              if (path) await onPullConfirm(path)
            }}>
              {tr('files.chooseLocation')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isPushDialogOpen} onOpenChange={guardActionClose(setIsPushDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.importFile')}</GlassDialogTitle>
          <GlassDialogDescription>
            {tr('files.importFileDescPrefix')} <span className="font-mono text-[13px]">{dialogTargetFile?.path}</span>
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsPushDialogOpen(false)}>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" onClick={async () => {
              const path = await chooseLocalFile()
              if (path) { onPushConfirm(path); setIsPushDialogOpen(false) }
            }}>
              {tr('files.chooseFile')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isRenameDialogOpen} onOpenChange={guardActionClose((open) => {
        setIsRenameDialogOpen(open)
        if (open && dialogTargetFile) setRenameValue(dialogTargetFile.name)
      })}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.rename')}</GlassDialogTitle>
          <GlassDialogDescription>{tr('files.renameDesc', { name: dialogTargetFile?.name ?? '' })}</GlassDialogDescription>
          <GlassInput
            material="tinted"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            clearable={false}
            aria-label={tr('files.newName')}
            value={renameValue}
            onValueChange={(value) => setRenameValue(value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && renameValue.trim()) {
                onRenameConfirm(renameValue)
                setIsRenameDialogOpen(false)
              }
            }}
            autoFocus
          />
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsRenameDialogOpen(false)}>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" disabled={!renameValue.trim()} onClick={() => { onRenameConfirm(renameValue); setIsRenameDialogOpen(false) }}>
              {tr('files.rename')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isMoveDialogOpen} onOpenChange={guardActionClose((open) => {
        setIsMoveDialogOpen(open)
        if (open && dialogTargetFile) {
          const parent = dialogTargetFile.path.slice(0, dialogTargetFile.path.lastIndexOf('/')) || '/'
          setMoveValue(parent)
        }
      })}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.move')}</GlassDialogTitle>
          <GlassDialogDescription>
            {tr('files.moveDescPrefix')} <span className="font-mono text-[13px]">{dialogTargetFile?.name}</span> {tr('files.moveDescSuffix')}
          </GlassDialogDescription>
          <GlassInput
            material="tinted"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            clearable={false}
            aria-label={tr('files.destinationDirectory')}
            value={moveValue}
            onValueChange={(value) => setMoveValue(value)}
            placeholder="/sdcard/destination"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && moveValue.trim()) {
                onMoveConfirm(moveValue)
                setIsMoveDialogOpen(false)
              }
            }}
            autoFocus
          />
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsMoveDialogOpen(false)}>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" disabled={!moveValue.trim()} onClick={() => { onMoveConfirm(moveValue); setIsMoveDialogOpen(false) }}>
              {tr('files.move')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog alert open={isDeleteDialogOpen} onOpenChange={guardActionClose(setIsDeleteDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.deleteFile')}</GlassDialogTitle>
          <GlassDialogDescription>{tr('files.deleteFileDesc', { name: dialogTargetFile?.name ?? '' })}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="destructive" value="confirm" onClick={onDeleteConfirm}>
              {tr('files.delete')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isNewFolderDialogOpen} onOpenChange={guardActionClose((open) => {
        setIsNewFolderDialogOpen(open)
        if (open) setFolderName('')
      })}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.newFolder')}</GlassDialogTitle>
          <GlassDialogDescription>{tr('files.newFolderDesc')}</GlassDialogDescription>
          <GlassInput
            material="tinted"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            clearable={false}
            aria-label={tr('files.folderName')}
            value={folderName}
            onValueChange={(value) => setFolderName(value)}
            placeholder={tr('files.folderName')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && folderName.trim()) {
                onNewFolderConfirm(folderName)
                setIsNewFolderDialogOpen(false)
              }
            }}
            autoFocus
          />
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsNewFolderDialogOpen(false)}>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" disabled={!folderName.trim()} onClick={() => { onNewFolderConfirm(folderName); setIsNewFolderDialogOpen(false) }}>
              {tr('files.create')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isBatchPullDialogOpen} onOpenChange={guardActionClose(setIsBatchPullDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.exportFilesTitle', { count: selectedCount })}</GlassDialogTitle>
          <GlassDialogDescription>{tr('files.batchPullDesc')}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsBatchPullDialogOpen(false)}>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" onClick={async () => {
              const dir = await chooseLocalDirectory()
              if (dir) { onBatchPullConfirm(dir); setIsBatchPullDialogOpen(false) }
            }}>
              {tr('files.chooseDirectory')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog alert open={isBatchDeleteDialogOpen} onOpenChange={guardActionClose(setIsBatchDeleteDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>{tr('files.deleteFilesTitle', { count: selectedCount })}</GlassDialogTitle>
          <GlassDialogDescription>
            {tr('files.batchDeleteDesc')}
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>{tr('files.cancel')}</GlassDialogClose>
            <GlassDialogClose variant="destructive" value="confirm" onClick={onBatchDeleteConfirm}>
              {tr('files.deleteAll')}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </>
  )
}
