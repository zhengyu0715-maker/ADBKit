import { useState } from 'react'
import { motion } from 'motion/react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { toast } from '@/lib/toast'
import {
  IconDeviceMobile as Smartphone,
  IconStack2 as Layers,
  IconHash as Hash,
  IconShield as Shield,
  IconCpu as Cpu,
  IconBuildingFactory as Factory,
  IconKey as KeyRound,
  IconWifi as Wifi,
  IconBattery as Battery,
  IconDeviceUsb as HardDrive,
  IconDeviceSdCard as MemoryStick,
  IconTag as Tag,
  IconInfoCircle as Info,
  IconPlugConnected as Cable,
  IconCheck as Check,
  IconCopy as Copy,
  IconRefresh as RefreshCw
} from "@tabler/icons-react"
import { cn } from '@/lib/utils'
import { Button } from '@astryxdesign/core/Button'
import { useDevices } from '@/hooks/useDevices'
import type { DeviceInfo } from '@/lib/types'
import { useT } from '@/lib/i18n'

interface InfoCell {
  label: string
  value: string
  icon: React.ElementType
  mono?: boolean
}

function isWireless(serial: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(serial)
}

function buildCells(deviceInfo: DeviceInfo, tr: ReturnType<typeof useT>): InfoCell[] {
  const cells: InfoCell[] = []

  if (deviceInfo.model) cells.push({ label: tr('devices.model'), value: deviceInfo.model, icon: Smartphone })
  if (deviceInfo.brand) cells.push({ label: tr('devices.brand'), value: deviceInfo.brand, icon: Tag })
  if (deviceInfo.manufacturer) cells.push({ label: tr('devices.maker'), value: deviceInfo.manufacturer, icon: Factory })
  if (deviceInfo.codename) cells.push({ label: tr('devices.codename'), value: deviceInfo.codename, icon: Info, mono: true })
  if (deviceInfo.androidVersion) cells.push({ label: tr('devices.android'), value: deviceInfo.androidVersion, icon: Smartphone })
  if (deviceInfo.sdkVersion) cells.push({ label: tr('devices.sdk'), value: `API ${deviceInfo.sdkVersion}`, icon: Layers })
  if (deviceInfo.buildId) cells.push({ label: tr('devices.buildId'), value: deviceInfo.buildId, icon: Hash, mono: true })
  if (deviceInfo.securityPatch) cells.push({ label: tr('devices.patch'), value: deviceInfo.securityPatch, icon: Shield })
  if (deviceInfo.abis) cells.push({ label: tr('devices.abi'), value: deviceInfo.abis, icon: Cpu, mono: true })
  if (deviceInfo.serial) cells.push({ label: tr('devices.serial'), value: deviceInfo.serial, icon: Hash, mono: true })
  if (deviceInfo.batteryLevel) cells.push({ label: tr('dashboard.battery'), value: deviceInfo.batteryLevel, icon: Battery })
  if (deviceInfo.storageInfo) cells.push({ label: tr('devices.storage'), value: deviceInfo.storageInfo, icon: HardDrive, mono: true })
  if (deviceInfo.ramTotal) cells.push({ label: tr('devices.ram'), value: deviceInfo.ramTotal, icon: MemoryStick })
  if (deviceInfo.ipAddress) cells.push({ label: tr('dashboard.ipAddress'), value: deviceInfo.ipAddress, icon: Wifi, mono: true })
  if (deviceInfo.rootStatus) cells.push({ label: tr('devices.root'), value: deviceInfo.rootStatus, icon: KeyRound })
  cells.push({ label: tr('nav.mode'), value: isWireless(deviceInfo.serial) ? 'Wi-Fi' : 'USB', icon: Cable })
  if (deviceInfo.transportId) cells.push({ label: tr('devices.transport'), value: deviceInfo.transportId, icon: Hash, mono: true })
  if (deviceInfo.product) cells.push({ label: tr('devices.product'), value: deviceInfo.product, icon: Info, mono: true })
  if (deviceInfo.device) cells.push({ label: tr('nav.device'), value: deviceInfo.device, icon: Info, mono: true })
  if (deviceInfo.connectionLabel) cells.push({ label: tr('devices.connection'), value: deviceInfo.connectionLabel, icon: Wifi, mono: true })

  return cells
}

export function DeviceDetailPanel() {
  const tr = useT()
  const reduced = useReducedMotion()
  const { activeSerial, deviceInfo, loading, refreshDevices } = useDevices()
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const cells = deviceInfo ? buildCells(deviceInfo, tr) : []

  async function handleCopy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(label)
      toast.success(tr('devices.copiedLabel', { label }))
      window.setTimeout(() => setCopiedKey(null), 1200)
    } catch {
      toast.error(tr('devices.copyFailed'))
    }
  }

  return (
    <section className="m3-surface rounded-3xl p-5 border border-border/60 bg-card shadow-[var(--shadow-card)] w-full">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-[18px] font-semibold text-[var(--color-text-primary)]">
          <span className="text-[var(--color-text-secondary)]"><Info className="h-3.5 w-3.5" /></span>
          {tr('devices.specifications')}
        </h3>
        {activeSerial && (
          <Button
            variant="ghost"
            isIconOnly
            size="sm"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={refreshDevices}
            isDisabled={loading}
            label={tr('devices.refreshDetailsAria')}
            icon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
          />
        )}
      </div>
      {!deviceInfo ? (
        <p className="text-[14px] text-muted-foreground py-4 text-center">{tr('devices.noActiveDetails')}</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {cells.map((cell) => {
            const Icon = cell.icon
            const isCopied = copiedKey === cell.label
            return (
              <motion.button
                key={cell.label}
                type="button"
                whileHover={reduced ? undefined : { scale: 1.01 }}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                onClick={() => handleCopy(cell.label, cell.value)}
                className="group flex items-start gap-2.5 rounded-xl border border-border/40 bg-muted/10 p-2.5 text-left transition-colors hover:border-border/60 hover:bg-muted/20 hover:shadow-sm cursor-pointer"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-background border border-border/40 text-muted-foreground group-hover:text-primary transition-colors">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[14px] text-muted-foreground/80">
                      {cell.label}
                    </p>
                    <span className="flex h-3 w-3 items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
                      {isCopied ? (
                        <Check className="h-2.5 w-2.5 text-success" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 text-muted-foreground/50 group-hover:text-primary" />
                      )}
                    </span>
                  </div>
                  <p className={cn('mt-0.5 truncate text-[14px] font-semibold text-foreground', cell.mono && 'font-mono text-[13px]')}>
                    {cell.value}
                  </p>
                </div>
              </motion.button>
            )
          })}
        </div>
      )}
    </section>
  )
}
