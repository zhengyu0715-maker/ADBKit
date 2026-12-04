import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IconDeviceMobile,
  IconCamera,
  IconArticle,
  IconFolderOpen,
  IconPower,
  IconWaveSine,
  IconBattery,
  IconWifi,
  IconUsb,
  IconShieldLock,
  IconPalette,
} from '@tabler/icons-react'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { useDisplayStatus } from '@/hooks/useDisplayStatus'
import { useRootStatus } from '@/hooks/useRootStatus'
import { useMonitor } from '@/hooks/useMonitor'
import type { DeviceInfo } from '@/lib/types'

interface DeviceStageProps {
  deviceInfo: DeviceInfo
  nickname: string | undefined
  onReboot: (mode: string) => void
}

const REBOOT_MODES = [
  { label: 'System', value: 'system' },
  { label: 'Recovery', value: 'recovery' },
  { label: 'Fastbootd', value: 'fastboot' },
] as const

const SHORTCUTS = [
  { key: 'screen', label: 'Scrcpy', icon: IconCamera, path: '/scrcpy' },
  { key: 'terminal', label: 'Terminal', icon: IconArticle, path: '/terminal' },
  { key: 'files', label: 'Files', icon: IconFolderOpen, path: '/files' },
] as const

function connectedSince(since: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  if (hours < 24) return remaining > 0 ? `${hours}h ${remaining}m ago` : `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function BigTile({
  label,
  value,
  caption,
  icon,
}: {
  label: string
  value: string
  caption?: string
  icon: React.ReactNode
}) {
  return (
    <div className="m3-inset flex flex-col gap-2 p-4">
      <HStack gap={2} vAlign="center">
        {icon}
        <Text type="body" color="secondary">{label}</Text>
      </HStack>
      <HStack gap={2} vAlign="end" wrap="wrap">
        <Text size="4xl" weight="semibold" hasTabularNumbers>{value}</Text>
        {caption && (
          <Text type="body" color="secondary">{caption}</Text>
        )}
      </HStack>
    </div>
  )
}

function StatusTile({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="m3-inset flex flex-col gap-2 p-4">
      <HStack gap={2} vAlign="center">
        {icon}
        <Text type="body" color="secondary">{label}</Text>
      </HStack>
      <Text type="body" weight="semibold" hasTabularNumbers size="xl" maxLines={1}>{value}</Text>
    </div>
  )
}

export function DeviceStage({
  deviceInfo,
  nickname,
  onReboot,
}: DeviceStageProps) {
  const navigate = useNavigate()
  const [rebootOpen, setRebootOpen] = useState(false)
  const connectedAt = useRef({ serial: '', at: 0 })
  const [now, setNow] = useState(Date.now())

  if (connectedAt.current.serial !== deviceInfo.serial) {
    connectedAt.current = { serial: deviceInfo.serial, at: Date.now() }
  }

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const isOnline = deviceInfo.state === 'device'
  const { status: displayStatus } = useDisplayStatus(deviceInfo.serial, isOnline)
  const { status: rootStatus } = useRootStatus(deviceInfo.serial, isOnline)
  const { snapshot } = useMonitor(deviceInfo.serial, isOnline)

  const displayName = nickname || deviceInfo.model || deviceInfo.product || deviceInfo.serial
  const secondary = nickname
    ? (deviceInfo.model ?? deviceInfo.serial)
    : (deviceInfo.connectionLabel || deviceInfo.serial)

  const isWireless = deviceInfo.serial.includes(':')
  const ipAddress = deviceInfo.ipAddress || (isWireless ? deviceInfo.serial.split(':')[0] : '')
  const batteryFromInfo = deviceInfo.batteryLevel
    ? parseInt(deviceInfo.batteryLevel.replace(/%/g, ''), 10)
    : null
  const battery = snapshot?.batteryLevel ?? (batteryFromInfo !== null && Number.isFinite(batteryFromInfo) ? batteryFromInfo : null)

  return (
    <div className="m3-surface flex h-full flex-col p-5">
      <VStack gap={5} className="h-full" justify="between">
        <VStack gap={5} className="flex-1">
          <HStack gap={4} vAlign="center" wrap="wrap">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-accent-muted)] text-[var(--color-text-accent)]">
              <IconDeviceMobile size={28} stroke={1.5} />
            </div>
            <VStack gap={0.5} className="min-w-0 flex-1">
              <Heading level={2} type="display-3" weight="semibold" maxLines={1}>
                {displayName}
              </Heading>
              <Text type="body" color="secondary" maxLines={1}>
                {secondary}
              </Text>
              <Text type="code" color="secondary" maxLines={1}>
                {deviceInfo.serial}
              </Text>
            </VStack>
            <Text type="body" color="secondary">
              {isOnline
                ? `Connected ${connectedSince(connectedAt.current.at, now)}`
                : `State: ${deviceInfo.state}`}
            </Text>
          </HStack>

          {isOnline && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <BigTile
                label="Refresh rate"
                value={displayStatus && displayStatus.refreshRateHz > 0 ? `${Math.round(displayStatus.refreshRateHz)} Hz` : '—'}
                icon={<IconWaveSine size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <BigTile
                label="Battery"
                value={battery !== null ? `${battery}%` : '—'}
                caption={snapshot?.batteryCharging ? 'Charging' : undefined}
                icon={<IconBattery size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
            </div>
          )}

          {isOnline && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatusTile
                label="Connection"
                value={`Connected · ${isWireless ? 'Wireless' : 'USB'}`}
                icon={isWireless
                  ? <IconWifi size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
                  : <IconUsb size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatusTile
                label="IP Address"
                value={ipAddress || '—'}
                icon={<IconWifi size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatusTile
                label="Root status"
                value={rootStatus ? (rootStatus.rooted ? 'Rooted' : 'Not rooted') : (deviceInfo.rootStatus || '—')}
                icon={<IconShieldLock size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatusTile
                label="Color mode"
                value={displayStatus?.colorMode || '—'}
                icon={<IconPalette size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
            </div>
          )}

          {isOnline && (
            <div className="flex gap-3">
              {SHORTCUTS.map((shortcut) => {
                const Icon = shortcut.icon
                return (
                  <Button
                    key={shortcut.key}
                    label={shortcut.label}
                    icon={<Icon size={28} stroke={1.5} />}
                    variant="secondary"
                    size="lg"
                    className="min-w-0 flex-1"
                    onClick={() => navigate(shortcut.path)}
                  />
                )
              })}
            </div>
          )}
        </VStack>

        <div className="flex justify-end">
          {isOnline && (
            <div className="relative">
              <Button
                label="Reboot device"
                icon={<IconPower size={22} stroke={1.5} />}
                variant="secondary"
                size="md"
                aria-expanded={rebootOpen}
                onClick={() => setRebootOpen((open) => !open)}
                className="gap-3 bg-[var(--color-accent)] px-6 text-[18px] text-[var(--color-on-accent)] hover:bg-[var(--color-accent)] aria-expanded:bg-[var(--color-accent)] aria-expanded:text-[var(--color-on-accent)]"
              />
              <div
                className="reboot-flyout"
                data-open={rebootOpen}
                aria-hidden={!rebootOpen}
              >
                {REBOOT_MODES.map((mode) => (
                  <button
                    key={mode.value}
                    type="button"
                    tabIndex={rebootOpen ? 0 : -1}
                    onClick={() => {
                      setRebootOpen(false)
                      onReboot(mode.value)
                    }}
                    className="rounded-lg bg-[var(--color-surface-inset)] px-4 py-2 text-[16px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-accent-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </VStack>
    </div>
  )
}
