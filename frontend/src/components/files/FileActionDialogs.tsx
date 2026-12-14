import { useState } from 'react'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import type { FileEntry } from '@/lib/types'
import { DIALOG_CONFIRM_CLASS } from '@/lib/glass'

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
  const [renameValue, setRenameValue] = useState('')
  const [folderName, setFolderName] = useState('')
  const [moveValue, setMoveValue] = useState('')

  return (
    <>
      <GlassDialog open={isPullDialogOpen} onOpenChange={guardActionClose(setIsPullDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>Export File</GlassDialogTitle>
          <GlassDialogDescription>Export this file from device to PC.</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsPullDialogOpen(false)}>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" onClick={async () => {
              const path = await chooseLocalSaveFile(dialogTargetFile?.name ?? 'exported-file')
              if (path) await onPullConfirm(path)
            }}>
              Choose Location
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isPushDialogOpen} onOpenChange={guardActionClose(setIsPushDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>Import File</GlassDialogTitle>
          <GlassDialogDescription>
            Import a file to <span className="font-mono text-[13px]">{dialogTargetFile?.path}</span>
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsPushDialogOpen(false)}>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" onClick={async () => {
              const path = await chooseLocalFile()
              if (path) { onPushConfirm(path); setIsPushDialogOpen(false) }
            }}>
              Choose File
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isRenameDialogOpen} onOpenChange={guardActionClose((open) => {
        setIsRenameDialogOpen(open)
        if (open && dialogTargetFile) setRenameValue(dialogTargetFile.name)
      })}>
        <GlassDialogContent>
          <GlassDialogTitle>Rename</GlassDialogTitle>
          <GlassDialogDescription>Rename {dialogTargetFile?.name}</GlassDialogDescription>
          <GlassInput
            material="tinted"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            clearable={false}
            aria-label="New name"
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
            <GlassDialogClose onClick={() => setIsRenameDialogOpen(false)}>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" disabled={!renameValue.trim()} onClick={() => { onRenameConfirm(renameValue); setIsRenameDialogOpen(false) }}>
              Rename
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
          <GlassDialogTitle>Move</GlassDialogTitle>
          <GlassDialogDescription>
            Move <span className="font-mono text-[13px]">{dialogTargetFile?.name}</span> to a destination directory on the device.
          </GlassDialogDescription>
          <GlassInput
            material="tinted"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            clearable={false}
            aria-label="Destination directory"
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
            <GlassDialogClose onClick={() => setIsMoveDialogOpen(false)}>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" disabled={!moveValue.trim()} onClick={() => { onMoveConfirm(moveValue); setIsMoveDialogOpen(false) }}>
              Move
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog alert open={isDeleteDialogOpen} onOpenChange={guardActionClose(setIsDeleteDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>Delete File</GlassDialogTitle>
          <GlassDialogDescription>{`Delete ${dialogTargetFile?.name ?? ''}? This cannot be undone.`}</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose variant="destructive" value="confirm" onClick={onDeleteConfirm}>
              Delete
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isNewFolderDialogOpen} onOpenChange={guardActionClose((open) => {
        setIsNewFolderDialogOpen(open)
        if (open) setFolderName('')
      })}>
        <GlassDialogContent>
          <GlassDialogTitle>New Folder</GlassDialogTitle>
          <GlassDialogDescription>Create a new folder in the current directory.</GlassDialogDescription>
          <GlassInput
            material="tinted"
            className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            clearable={false}
            aria-label="Folder name"
            value={folderName}
            onValueChange={(value) => setFolderName(value)}
            placeholder="Folder name"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && folderName.trim()) {
                onNewFolderConfirm(folderName)
                setIsNewFolderDialogOpen(false)
              }
            }}
            autoFocus
          />
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsNewFolderDialogOpen(false)}>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" disabled={!folderName.trim()} onClick={() => { onNewFolderConfirm(folderName); setIsNewFolderDialogOpen(false) }}>
              Create
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog open={isBatchPullDialogOpen} onOpenChange={guardActionClose(setIsBatchPullDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>Export {selectedCount} File(s)</GlassDialogTitle>
          <GlassDialogDescription>Choose a directory on your computer to save the selected files.</GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose onClick={() => setIsBatchPullDialogOpen(false)}>Cancel</GlassDialogClose>
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} value="confirm" onClick={async () => {
              const dir = await chooseLocalDirectory()
              if (dir) { onBatchPullConfirm(dir); setIsBatchPullDialogOpen(false) }
            }}>
              Choose Directory
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassDialog alert open={isBatchDeleteDialogOpen} onOpenChange={guardActionClose(setIsBatchDeleteDialogOpen)}>
        <GlassDialogContent>
          <GlassDialogTitle>{`Delete ${selectedCount} File(s)`}</GlassDialogTitle>
          <GlassDialogDescription>
            This will permanently delete the selected files from the device. This cannot be undone.
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose variant="destructive" value="confirm" onClick={onBatchDeleteConfirm}>
              Delete All
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </>
  )
}
