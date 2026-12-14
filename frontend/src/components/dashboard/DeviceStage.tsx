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
  IconBatteryCharging,
  IconWifi,
  IconUsb,
  IconShieldLock,
  IconPalette,
} from '@tabler/icons-react'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { useDisplayStatus } from '@/hooks/useDisplayStatus'
import { useRootStatus } from '@/hooks/useRootStatus'
import { useMonitor } from '@/hooks/useMonitor'
import { useMetricsHistoryStore } from '@/stores/metricsHistoryStore'
import { translate, useI18nStore, useT, type Language } from '@/lib/i18n'
import type { DeviceInfo } from '@/lib/types'
import { GLASS_REGULAR_TINT } from '@/lib/glass'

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

function connectedSince(since: number, now: number, language: Language): string {
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  if (seconds < 60) return translate(language, 'dashboard.justNow')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return translate(language, 'dashboard.minutesAgo', { m: minutes })
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  if (hours < 24) {
    return remaining > 0
      ? translate(language, 'dashboard.hoursMinutesAgo', { h: hours, m: remaining })
      : translate(language, 'dashboard.hoursAgo', { h: hours })
  }
  return translate(language, 'dashboard.daysAgo', { d: Math.floor(hours / 24) })
}

function BigTile({
  label,
  value,
  caption,
  icon,
  children,
}: {
  label: string
  value: string
  caption?: string
  icon: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="m3-tile flex flex-col gap-2 p-4">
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
      {children}
    </div>
  )
}

function BatteryMeter({ level, charging }: { level: number | null; charging: boolean }) {
  const ratio = level === null ? 0 : Math.min(100, Math.max(0, level)) / 100
  const tone =
    level !== null && level <= 20 && !charging ? 'bg-[var(--color-error)]' : 'bg-[var(--color-success)]'
  return (
    <div className="m3-meter h-10" aria-hidden="true">
      <div className={`m3-meter-fill ${tone}`} style={{ transform: `scaleX(${ratio})` }}>
        {charging && (
          <>
            <div className="m3-meter-wave" />
            <div className="m3-meter-bubbles" />
          </>
        )}
      </div>
    </div>
  )
}

const SPARK_WIDTH = 320
const SPARK_HEIGHT = 56
const SPARK_PAD = 6

function RefreshSparkline({ values }: { values: number[] }) {
  const t = useT()
  if (values.length < 2) {
    return (
      <div className="m3-tile flex h-10 items-center justify-center px-2">
        <Text type="body" color="secondary">{t('dashboard.collectingSamples')}</Text>
      </div>
    )
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(max - min, 10)
  const lo = min - span * 0.15
  const hi = max + span * 0.15
  const usableHeight = SPARK_HEIGHT - SPARK_PAD * 2
  const toY = (value: number) => SPARK_PAD + usableHeight - ((value - lo) / (hi - lo)) * usableHeight

  const coords = values.map((value, index) => ({
    x: (index / (values.length - 1)) * SPARK_WIDTH,
    y: toY(value),
  }))

  const points = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const areaPoints = `0,${SPARK_HEIGHT} ${points} ${SPARK_WIDTH},${SPARK_HEIGHT}`
  const lastYPct = (coords[coords.length - 1].y / SPARK_HEIGHT) * 100

  return (
    <div className="m3-tile relative h-10 overflow-hidden">
      <svg
        viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
        preserveAspectRatio="none"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="refresh-spark-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-primary)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--chart-primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <polygon points={areaPoints} fill="url(#refresh-spark-fill)" />
        <polyline
          points={points}
          fill="none"
          stroke="var(--chart-primary)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden="true"
        style={{ top: `${lastYPct.toFixed(2)}%` }}
        className="pointer-events-none absolute right-0 h-2.5 w-2.5 -translate-y-1/2 translate-x-1/2 rounded-full bg-[var(--chart-primary)] ring-2 ring-[var(--color-background-card)]"
      />
    </div>
  )
}

function StatusTile({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="m3-tile flex flex-col gap-2 p-4">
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
  const t = useT()
  const language = useI18nStore((state) => state.language)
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
  const refreshHistory = useMetricsHistoryStore((state) => state.refreshHistory)

  const displayName = nickname || deviceInfo.model || deviceInfo.product || deviceInfo.serial
  const secondary = nickname
    ? (deviceInfo.model ?? deviceInfo.serial)
    : (deviceInfo.connectionLabel || deviceInfo.serial)

  const isWireless = deviceInfo.serial.includes(':')
  // Wireless serials are the full "IP:port" address; show it whole.
  const ipAddress = isWireless ? deviceInfo.serial : (deviceInfo.ipAddress || '')
  const batteryFromInfo = deviceInfo.batteryLevel
    ? parseInt(deviceInfo.batteryLevel.replace(/%/g, ''), 10)
    : null
  const battery = snapshot?.batteryLevel ?? (batteryFromInfo !== null && Number.isFinite(batteryFromInfo) ? batteryFromInfo : null)

  // Plain card surface (2026-12-12, audit #5): the whole content card is
  // layout, and glass belongs on controls, never on layout. Only the
  // shortcut/reboot buttons below are glass.
  return (
    <div className="m3-surface flex h-full flex-col rounded-[24px] p-5">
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
                ? t('dashboard.connectedSince', { time: connectedSince(connectedAt.current.at, now, language) })
                : t('dashboard.state', { state: deviceInfo.state })}
            </Text>
          </HStack>

          {isOnline && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <BigTile
                label={t('dashboard.refreshRate')}
                value={displayStatus && displayStatus.refreshRateHz > 0 ? `${Math.round(displayStatus.refreshRateHz)} Hz` : '—'}
                icon={<IconWaveSine size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              >
                <RefreshSparkline values={refreshHistory} />
              </BigTile>
              <BigTile
                label={t('dashboard.battery')}
                value={battery !== null ? `${battery}%` : '—'}
                caption={snapshot?.batteryCharging ? t('dashboard.charging') : undefined}
                icon={snapshot?.batteryCharging
                  ? <IconBatteryCharging size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
                  : <IconBattery size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              >
                <BatteryMeter level={battery} charging={snapshot?.batteryCharging ?? false} />
              </BigTile>
            </div>
          )}

          {isOnline && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatusTile
                label={t('dashboard.connection')}
                value={`${t('dashboard.connected')} · ${isWireless ? t('dashboard.wireless') : 'USB'}`}
                icon={isWireless
                  ? <IconWifi size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
                  : <IconUsb size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatusTile
                label={t('dashboard.ipAddress')}
                value={ipAddress || '—'}
                icon={<IconWifi size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatusTile
                label={t('dashboard.rootStatus')}
                value={rootStatus ? (rootStatus.rooted ? t('dashboard.rooted') : t('dashboard.notRooted')) : (deviceInfo.rootStatus || '—')}
                icon={<IconShieldLock size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatusTile
                label={t('dashboard.colorMode')}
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
                  <GlassButton
                    key={shortcut.key}
                    tint={GLASS_REGULAR_TINT}
                    size="lg"
                    icon={<Icon size={18} stroke={1.5} />}
                    iconPosition="start"
                    onClick={() => navigate(shortcut.path)}
                    className="min-w-0 flex-1"
                  >
                    {shortcut.label}
                  </GlassButton>
                )
              })}
            </div>
          )}
        </VStack>

        <div className="flex justify-end">
          {isOnline && (
            <div className="relative">
              {/* Reboot is a low-frequency destructive-adjacent action:
                  regular glass, no accent (audit #5). */}
              <GlassButton
                tint={GLASS_REGULAR_TINT}
                size="lg"
                icon={<IconPower size={18} stroke={1.5} />}
                iconPosition="start"
                aria-expanded={rebootOpen}
                onClick={() => setRebootOpen((open) => !open)}
              >
                {t('dashboard.rebootDevice')}
              </GlassButton>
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
                    className="rounded-lg bg-[var(--color-surface-inset)] px-4 py-2 text-[16px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-accent-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
                  >
                    {mode.value === 'system' ? t('dashboard.system') : mode.label}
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
