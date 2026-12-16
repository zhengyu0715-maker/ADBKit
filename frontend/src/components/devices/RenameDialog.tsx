import { useEffect, useRef, useState } from 'react'
import {
  IconPencil as Pencil,
  IconX as X,
} from "@tabler/icons-react"
import { Button } from '@astryxdesign/core/Button'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { setDeviceNickname, clearDeviceNickname } from '@/services/deviceService'
import { useDevices } from '@/hooks/useDevices'
import { toast } from '@/lib/toast'
import { useDialogFocus } from '@/lib/useDialogFocus'
import { useT } from '@/lib/i18n'

export function RenameDialog({ serial, currentNickname, onClose }: {
  serial: string
  currentNickname: string
  onClose: () => void
}) {
  const tr = useT()
  const { setNickname: setLocalNickname } = useDevices()
  const [draft, setDraft] = useState(currentNickname)
  const [saving, setSaving] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  useDialogFocus(true, panelRef)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const handleSave = async () => {
    const trimmed = draft.trim()
    setSaving(true)
    try {
      if (trimmed) {
        await setDeviceNickname(serial, trimmed)
        setLocalNickname(serial, trimmed)
        toast.success(tr('devices.deviceRenamed'), { description: tr('devices.nicknameSetTo', { name: trimmed }) })
      } else {
        await clearDeviceNickname(serial)
        setLocalNickname(serial, '')
        toast.success(tr('devices.nicknameCleared'))
      }
      onClose()
    } catch (e) {
      toast.error(tr('devices.failedSaveNickname'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="fixed inset-0 bg-background/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={tr('devices.renameDevice')}
        className="relative z-10 w-full max-w-sm rounded-lg border border-border bg-popover p-5 shadow-[var(--shadow-floating)]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">{tr('devices.renameDevice')}</h3>
          <button
            type="button"
            aria-label={tr('common.close')}
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-[var(--color-background-muted)] hover:text-foreground focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="rounded-md bg-muted/50 px-3 py-2">
            <p className="text-[14px] text-muted-foreground">{tr('devices.serial')}</p>
            <p className="font-mono text-[13px]">{serial}</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nickname" className="text-[14px] font-medium text-muted-foreground">{tr('devices.nickname')}</label>
            <GlassInput
              id="nickname"
              material="tinted"
              aria-label={tr('devices.nickname')}
              value={draft}
              onValueChange={setDraft}
              placeholder={tr('devices.nicknamePlaceholder')}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSave()
              }}
              className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose} isDisabled={saving} label={tr('common.cancel')} />
          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            isDisabled={saving}
            isLoading={saving}
            icon={<Pencil className="h-3.5 w-3.5" />}
            label={tr('common.save')}
          />
        </div>
      </div>
    </div>
  )
}
