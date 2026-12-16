import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { IconSettings } from '@tabler/icons-react'
import type { UnblockResult } from '@/lib/types'
import { DIALOG_CONFIRM_CLASS } from '@/lib/glass'
import { useT } from '@/lib/i18n'

interface UnblockPathDialogProps {
  result: UnblockResult | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onRetry: () => void
}

export function UnblockPathDialog({
  result,
  open,
  onOpenChange,
  onRetry,
}: UnblockPathDialogProps) {
  const tr = useT()
  if (!result) return null

  const isVolumeMissing = result.type === 2

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <GlassDialogTitle>
          {isVolumeMissing ? tr('files.storageNotAvailable') : tr('files.pathNotAccessible')}
        </GlassDialogTitle>
        <GlassDialogDescription className="space-y-2">
          <span className="block font-mono text-[13px] bg-muted px-2 py-1.5 rounded border">
            {result.path}
          </span>
          {result.reason && (
            <span className="block text-[14px] text-foreground">{result.reason}</span>
          )}
          <span className="block text-[14px]">
            {isVolumeMissing
              ? tr('files.removableStorageDisconnected')
              : tr('files.pathProtected')}
          </span>
        </GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose onClick={() => onOpenChange(false)}>
            {tr('files.cancel')}
          </GlassDialogClose>
          {isVolumeMissing && (
            <GlassDialogClose variant="solid" className={DIALOG_CONFIRM_CLASS} onClick={onRetry}>
              {tr('files.retry')}
            </GlassDialogClose>
          )}
          {!isVolumeMissing && (
            <GlassDialogClose onClick={() => {
              onOpenChange(false)
            }}>
              <IconSettings className="h-3.5 w-3.5" />
              {tr('files.openDeviceSettings')}
            </GlassDialogClose>
          )}
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
