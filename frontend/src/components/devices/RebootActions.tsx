import { useState } from 'react'
import {
  IconRotate as RotateCw,
  IconPower as Power,
} from "@tabler/icons-react"
import { Button } from '@astryxdesign/core/Button'
import { rebootDevice } from '@/services/deviceService'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { toast } from '@/lib/toast'
import { useT, type TranslationKey } from '@/lib/i18n'

const REBOOT_MODES: { mode: string; label: TranslationKey; icon: typeof RotateCw; variant: 'primary' | 'secondary' }[] = [
  { mode: 'system', label: 'devices.reboot', icon: RotateCw, variant: 'primary' },
  { mode: 'recovery', label: 'devices.recovery', icon: Power, variant: 'secondary' },
]

export function RebootActions() {
  const tr = useT()
  const { activeSerial } = useDeviceStore()
  const [rebooting, setRebooting] = useState<string | null>(null)
  const [confirmMode, setConfirmMode] = useState<string | null>(null)

  const handleReboot = async (mode: string) => {
    if (!activeSerial) return
    setRebooting(mode)
    try {
      const message = await rebootDevice(activeSerial, mode)
      toast.success(tr('devices.toastRebootSent'), { description: message })
    } catch (e) {
      toast.error(tr('devices.toastRebootFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setRebooting(null)
      setConfirmMode(null)
    }
  }

  return (
    <section className="m3-surface rounded-3xl p-5">
      <h3 className="mb-4 flex items-center gap-2.5 text-[18px] font-semibold text-[var(--color-text-primary)]">
        {tr('devices.rebootActionsTitle')}
      </h3>
      {!activeSerial ? (
        <p className="text-[14px] text-muted-foreground">{tr('devices.selectDeviceFirst')}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {REBOOT_MODES.map(({ mode, label, icon: Icon, variant }) => (
            <div key={mode}>
              {confirmMode === mode ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleReboot(mode)}
                    isDisabled={rebooting !== null}
                    isLoading={rebooting === mode}
                    label={tr('devices.confirmReboot', { label: tr(label) })}
                  />
                  <Button size="sm" variant="ghost" onClick={() => setConfirmMode(null)} isDisabled={rebooting !== null} label={tr('common.cancel')} />
                </div>
              ) : (
                <Button
                  size="sm"
                  variant={variant}
                  onClick={() => setConfirmMode(mode)}
                  isDisabled={rebooting !== null}
                  icon={<Icon className="h-3.5 w-3.5" />}
                  label={tr(label)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}