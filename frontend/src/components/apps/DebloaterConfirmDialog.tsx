import { useEffect, useState } from 'react'
import { IconAlertTriangle, IconShieldCheck, IconTrash } from '@tabler/icons-react'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { Badge } from '@astryxdesign/core/Badge'
import { GLASS_ACCENT } from '@/lib/glass'
import type { DebloatScanItem } from '@/lib/types'

interface DebloaterConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  action: 'debloat' | 'disable'
  items: DebloatScanItem[]
  busy?: boolean
  onConfirm: () => Promise<boolean> | void
}

export function DebloaterConfirmDialog({
  open,
  onOpenChange,
  action,
  items,
  busy = false,
  onConfirm,
}: DebloaterConfirmDialogProps) {
  const [ackCaution, setAckCaution] = useState(false)

  useEffect(() => {
    if (open) {
      setAckCaution(false)
    }
  }, [open])

  const safeCount = items.filter((i) => i.risk === 'safe').length
  const cautionItems = items.filter((i) => i.risk === 'caution')
  const autoEnableItems = items.filter((i) => i.autoEnableWarning)
  const hasCaution = cautionItems.length > 0
  const isDebloat = action === 'debloat'
  const canConfirm = !busy && (!hasCaution || ackCaution)

  const samplePkg = items[0]?.packageName ?? '<package>'
  const commandPreview = isDebloat
    ? `adb shell pm uninstall --user 0 ${samplePkg}`
    : `adb shell pm disable-user --user 0 ${samplePkg}`

  const handleConfirm = async () => {
    if (!canConfirm) return
    const ok = await onConfirm()
    if (ok !== false) {
      onOpenChange(false)
    }
  }

  return (
    <GlassDialog alert open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <div
          className={
            isDebloat
              ? 'flex items-start gap-4 bg-[color-mix(in_srgb,var(--color-error)_8%,transparent)]'
              : 'flex items-start gap-4'
          }
        >
          <div
            className={
              isDebloat
                ? 'mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-error)_16%,transparent)] text-[var(--color-text-error)]'
                : 'mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-background-muted)] text-[var(--color-text-secondary)]'
            }
          >
            {isDebloat ? <IconTrash size={24} stroke={1.75} /> : <IconAlertTriangle size={24} stroke={1.75} />}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5 text-left">
            <GlassDialogTitle>
              {isDebloat
                ? `Debloat ${items.length} package(s)`
                : `Disable ${items.length} package(s)`}
            </GlassDialogTitle>
            <GlassDialogDescription>
              {isDebloat
                ? 'Uninstalls packages and clears their app data & cache for user 0. System apps can still be restored in the Restore tab.'
                : 'Disables packages for user 0 without uninstalling them.'}
            </GlassDialogDescription>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {safeCount > 0 && <Badge variant="success" label={`${safeCount} Safe`} />}
            {cautionItems.length > 0 && (
              <Badge variant="warning" label={`${cautionItems.length} Caution`} />
            )}
          </div>

          <div className="rounded-xl bg-[var(--color-background-muted)]/50 px-4 py-2.5">
            <p className="text-[14px] font-medium uppercase tracking-wide text-[var(--color-text-secondary)]">
              ADB command preview
            </p>
            <code className="mt-1 block break-all font-mono text-[13px] text-[var(--color-text-primary)]">
              {commandPreview}
            </code>
          </div>

          {!isDebloat && autoEnableItems.length > 0 && (
            <div className="rounded-xl border border-[var(--color-warning)]/40 bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] px-4 py-3 text-[14px] text-[var(--color-text-primary)]">
              <p className="font-semibold text-[var(--color-text-warning)]">
                MIUI auto-re-enable warning
              </p>
              <p className="mt-0.5 text-[var(--color-text-secondary)]">
                {autoEnableItems.map((i) => i.appName).join(', ')} may re-enable automatically on some MIUI builds when only disabled. Use Debloat (--user 0) for reliable removal.
              </p>
            </div>
          )}

          {hasCaution && (
            <div className="space-y-3 rounded-xl border border-[var(--color-warning)]/40 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] p-4">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--color-text-warning)]">
                <IconShieldCheck size={18} stroke={1.75} />
                <span>Caution packages require acknowledgement</span>
              </div>
              <div className="max-h-32 space-y-2 overflow-y-auto scroll-pad">
                {cautionItems.map((item) => (
                  <div key={item.packageName} className="text-[14px]">
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {item.appName}
                    </span>{' '}
                    <span className="font-mono text-[13px] text-[var(--color-text-secondary)]">
                      ({item.packageName})
                    </span>
                    <p className="text-[var(--color-text-secondary)]">{item.description}</p>
                  </div>
                ))}
              </div>
              <Checkbox
                checked={ackCaution}
                onChange={setAckCaution}
                label="I understand the risks for these caution packages"
                color={GLASS_ACCENT}
                disabled={busy}
              />
            </div>
          )}
        </div>

        <GlassDialogFooter>
          <GlassDialogClose disabled={busy}>
            Cancel
          </GlassDialogClose>
          {/* A plain GlassButton, not a Close: when onConfirm returns
              false the dialog must stay open, which a Close would not. */}
          <GlassButton
            material="tinted"
            size="lg"
            disabled={!canConfirm}
            aria-disabled={!canConfirm || undefined}
            aria-busy={busy}
            onClick={handleConfirm}
            className={
              isDebloat
                ? 'bg-[var(--color-error)] text-[var(--color-on-error)]'
                : 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
            }
          >
            {isDebloat ? 'Debloat (--user 0)' : 'Disable selected'}
          </GlassButton>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
