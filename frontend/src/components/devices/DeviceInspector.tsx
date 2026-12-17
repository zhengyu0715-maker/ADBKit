import { useState } from 'react'
import {
  IconPower,
  IconCamera,
  IconWifi,
  IconClock,
  IconDeviceMobile,
  IconGauge,
  IconPalette,
  IconEye,
  IconWaveSine,
  IconAspectRatio,
  IconShieldLock,
  IconDownload,
} from '@tabler/icons-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { useDevices } from '@/hooks/useDevices'
import { useDisplayStatus } from '@/hooks/useDisplayStatus'
import { useRootStatus } from '@/hooks/useRootStatus'
import {
  takeDeviceScreenshot,
  setRefreshRateOverlay,
  setColorMode,
  toggleScreenPower,
  vivoRoot,
} from '@/services/deviceService'
import { selectSaveFile } from '@/services/fileService'
import { installPackageToSerial, selectApkFile } from '@/services/packageService'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import type { PerformanceSnapshot } from '@/lib/types'

interface DeviceInspectorProps {
  snapshot: PerformanceSnapshot | null
  monitorError: string | null
  onRename: () => void
}

function StatCard({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="m3-tile flex h-full flex-col gap-2 p-4">
      <HStack gap={2} vAlign="center">
        {icon}
        <Text type="body" color="secondary">{label}</Text>
      </HStack>
      <Text type="body" weight="semibold" hasTabularNumbers size="xl">{value}</Text>
    </div>
  )
}

function formatUptime(seconds?: number): string {
  if (!seconds || seconds <= 0) return '—'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

export function DeviceInspector({ snapshot, monitorError, onRename }: DeviceInspectorProps) {
  const t = useT()
  const { activeSerial, deviceInfo, nicknames, refreshing, refreshDevices } = useDevices()
  const { status: displayStatus, refresh: refreshDisplayStatus } = useDisplayStatus(
    activeSerial ?? '',
    deviceInfo?.state === 'device',
  )
  const { status: rootStatus, refresh: refreshRootStatus } = useRootStatus(
    activeSerial ?? '',
    deviceInfo?.state === 'device',
  )
  const [busy, setBusy] = useState(false)
  const [powerBusy, setPowerBusy] = useState(false)
  const [installingApk, setInstallingApk] = useState(false)
  const [overlayOn, setOverlayOn] = useState(false)
  const [colorBusy, setColorBusy] = useState(false)
  const [rootBusy, setRootBusy] = useState(false)
  void monitorError
  void onRename

  const name = activeSerial
    ? nicknames[activeSerial] || deviceInfo?.model || deviceInfo?.product || activeSerial
    : ''
  const serial = activeSerial ?? ''

  // Static device facts, shown as one compact line in the header row.
  const headerFacts = [
    deviceInfo?.model && deviceInfo.model !== name ? deviceInfo.model : '',
    deviceInfo?.androidVersion ? `Android ${deviceInfo.androidVersion}` : '',
    serial,
    deviceInfo?.ipAddress ?? '',
  ].filter(Boolean)

  async function handlePowerToggle() {
    if (!activeSerial) return
    setPowerBusy(true)
    try {
      const message = await toggleScreenPower(activeSerial)
      toast.success(t('devices.toastPowerDone'), { description: message })
      void refreshDisplayStatus()
    } catch (e) {
      toast.error(t('devices.toastPowerFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setPowerBusy(false)
    }
  }

  async function handleScreenshot() {
    if (!activeSerial) return
    const path = await selectSaveFile(`screenshot-${Date.now()}.png`)
    if (!path.trim()) return
    setBusy(true)
    try {
      const message = await takeDeviceScreenshot(activeSerial, path)
      toast.success(t('devices.toastScreenshotSaved'), { description: message })
    } catch (e) {
      toast.error(t('devices.toastScreenshotFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function handleOverlayToggle() {
    if (!activeSerial) return
    const next = !overlayOn
    setBusy(true)
    try {
      const message = await setRefreshRateOverlay(activeSerial, next)
      setOverlayOn(next)
      toast.success(next ? t('devices.toastOverlayOn') : t('devices.toastOverlayOff'), { description: message })
    } catch (e) {
      toast.error(t('devices.toastOverlayFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function handleColorMode(mode: string) {
    if (!activeSerial) return
    setColorBusy(true)
    try {
      const message = await setColorMode(activeSerial, mode)
      toast.success(t('devices.toastColorSwitched'), { description: message })
      void refreshDisplayStatus()
    } catch (e) {
      toast.error(t('devices.toastColorFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setColorBusy(false)
    }
  }

  async function handleVivoRoot() {
    if (!activeSerial) return
    setRootBusy(true)
    try {
      const message = await vivoRoot(activeSerial)
      toast.success(t('devices.toastRootDone'), { description: message })
      void refreshRootStatus()
      void refreshDevices()
    } catch (e) {
      toast.error(t('devices.toastRootFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setRootBusy(false)
    }
  }

  async function handleInstallApk() {
    if (!activeSerial) return
    const path = await selectApkFile()
    if (!path.trim()) return
    setInstallingApk(true)
    try {
      const message = await installPackageToSerial(activeSerial, path, true)
      toast.success(t('devices.toastApkInstalled'), { description: message })
    } catch (e) {
      toast.error(t('devices.toastApkFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setInstallingApk(false)
    }
  }

  return (
    <VStack gap={4}>
      <div className="m3-surface p-5">
        <HStack gap={3} vAlign="center" wrap="wrap">
          <div className="min-w-0 flex-1">
            <Heading level={2} type="display-2" weight="semibold" maxLines={1}>{name}</Heading>
            <HStack gap={3} vAlign="center" wrap="wrap" className="mt-1">
              <IconDeviceMobile size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
              <Text type="body" color="secondary" maxLines={1}>{headerFacts.join(' · ')}</Text>
              {snapshot && (
                <HStack gap={2} vAlign="center">
                  <IconClock size={16} className="text-[var(--color-text-secondary)]" />
                  <Text type="body" color="secondary" hasTabularNumbers>{t('devices.uptime')} {formatUptime(snapshot.uptimeSeconds)}</Text>
                </HStack>
              )}
            </HStack>
          </div>
          <GlassButton tint={GLASS_REGULAR_TINT} size="md" disabled={refreshing} aria-busy={refreshing} onClick={refreshDevices}>
            {t('common.refresh')}
          </GlassButton>
        </HStack>
      </div>

      {snapshot && (
        <div className="m3-surface p-5">
          <VStack gap={4}>
            <HStack gap={2} vAlign="center">
              <IconDeviceMobile size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
              <Heading level={2} weight="semibold">{t('devices.display')}</Heading>
            </HStack>
            {/* Five stat cards in a 3-column grid; Color mode takes the
                full row beneath so its three equal buttons fit 14px
                labels (Professional) without shrinking text. */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard
                label={t('devices.refreshRate')}
                value={displayStatus && displayStatus.refreshRateHz > 0 ? `${Math.round(displayStatus.refreshRateHz)} Hz` : '—'}
                icon={<IconWaveSine size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatCard
                label={t('devices.resolution')}
                value={displayStatus?.resolution || '—'}
                icon={<IconAspectRatio size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatCard
                label={t('devices.screen')}
                value={displayStatus?.screenState === 'on' ? t('devices.on') : displayStatus?.screenState === 'off' ? t('devices.off') : '—'}
                icon={<IconEye size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatCard
                label={t('devices.connection')}
                value={serial.includes(':') ? serial : `USB · ${deviceInfo?.state ?? '—'}`}
                icon={<IconWifi size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <StatCard
                label={t('devices.root')}
                value={rootStatus ? (rootStatus.rooted ? t('devices.rooted') : t('devices.notRooted')) : '—'}
                icon={<IconShieldLock size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />}
              />
              <div className="m3-tile flex h-full flex-col gap-2 p-4 sm:col-span-2 lg:col-span-3">
                <HStack gap={2} vAlign="center">
                  <IconPalette size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
                  <Text type="body" color="secondary">{t('devices.colorMode')}</Text>
                </HStack>
                <Text type="body" weight="semibold" size="xl">{displayStatus?.colorMode || t('common.unknown')}</Text>
                <div className="mt-auto grid grid-cols-3 gap-2 pt-1">
                  {[
                    { mode: '0', label: t('devices.natural') },
                    { mode: '1', label: t('devices.professional') },
                    { mode: '2', label: t('devices.vivid') },
                  ].map(({ mode, label }) => (
                    <GlassButton
                      key={mode}
                      {...(displayStatus?.colorModeValue === Number(mode)
                        ? { material: 'tinted' as const }
                        : { tint: GLASS_REGULAR_TINT })}
                      size="md"
                      disabled={colorBusy}
                      aria-busy={colorBusy}
                      aria-pressed={displayStatus?.colorModeValue === Number(mode)}
                      title={label}
                      onClick={() => handleColorMode(mode)}
                      className={
                        displayStatus?.colorModeValue === Number(mode)
                          ? 'w-full bg-[var(--color-accent)] px-1 text-[var(--color-on-accent)]'
                          : 'w-full px-1'
                      }
                    >
                      {label}
                    </GlassButton>
                  ))}
                </div>
              </div>
            </div>
          </VStack>
        </div>
      )}

      <div className="m3-surface p-5">
        {/* Five equal action buttons filling the row: Power (screen
            on/off), Screenshot, Refresh overlay, Root, Install APK.
            Reboot actions live on the Dashboard. Separate glass buttons
            now, not one joined group (2026-12-11): each is its own clear
            pill, 40 px (md), flex-1 so the five share the row equally,
            each keeping its own disabled condition. The row cannot wrap,
            so on a narrow window it scrolls horizontally instead of
            squeezing the items; overflow-y-hidden keeps Windows from
            adding a phantom vertical scrollbar beside the horizontal
            one, and the hidden scrollbar takes no space. The py-3/-my-3
            pair gives the glass hover deformation room inside the clip
            boundary without moving the layout (2026-12-12: deformation
            was cut off top and bottom). */}
        <div className="-mx-3 -my-3 overflow-x-auto overflow-y-hidden px-3 py-3 [scrollbar-width:none]">
          <div className="flex w-full min-w-max gap-2">
            <GlassButton tint={GLASS_REGULAR_TINT} size="md" icon={<IconPower size={16} stroke={1.75} />} iconPosition="start" disabled={busy || powerBusy} aria-busy={powerBusy} onClick={handlePowerToggle} className="flex-1">
              {t('devices.powerToggle')}
            </GlassButton>
            <GlassButton tint={GLASS_REGULAR_TINT} size="md" icon={<IconCamera size={16} stroke={1.75} />} iconPosition="start" disabled={busy} onClick={handleScreenshot} className="flex-1">
              {t('devices.screenshot')}
            </GlassButton>
            <GlassButton tint={GLASS_REGULAR_TINT} size="md" icon={<IconGauge size={16} stroke={1.75} />} iconPosition="start" disabled={busy} onClick={handleOverlayToggle} className="flex-1">
              {t('devices.refreshOverlay')}
            </GlassButton>
            <GlassButton tint={GLASS_REGULAR_TINT} size="md" icon={<IconShieldLock size={16} stroke={1.75} />} iconPosition="start" disabled={busy || rootBusy} aria-busy={rootBusy} onClick={handleVivoRoot} className="flex-1">
              {t('devices.runRoot')}
            </GlassButton>
            <GlassButton tint={GLASS_REGULAR_TINT} size="md" icon={<IconDownload size={16} stroke={1.75} />} iconPosition="start" disabled={busy || installingApk} aria-busy={installingApk} onClick={handleInstallApk} className="flex-1">
              {t('devices.installApk')}
            </GlassButton>
          </div>
        </div>
      </div>
    </VStack>
  )
}
