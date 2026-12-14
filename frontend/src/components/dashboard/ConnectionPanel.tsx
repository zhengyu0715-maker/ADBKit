import { useEffect, useRef, useState } from 'react'
import {
  IconWifi,
  IconUsb,
  IconPlugConnected,
  IconAlertTriangle,
  IconDownload,
} from '@tabler/icons-react'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogIcon, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import {
  connectWireless,
  connectWirelessAutoPort,
  backToUSBWireless,
  getDeviceWlanIP,
  disconnectWireless,
  enableWirelessTCPIP,
  getWirelessHistory,
  saveWirelessHistory,
  getAutoInstallSettings,
} from '@/services/deviceService'
import { installPackageToSerial } from '@/services/packageService'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { useT } from '@/lib/i18n'
import type { WirelessHistoryEntry } from '@/lib/types'
import { toast } from '@/lib/toast'
import { GLASS_REGULAR_TINT } from '@/lib/glass'

function autoPortForIP(ip: string): string {
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return ''
  const octet = Number(parts[3])
  if (!Number.isInteger(octet) || octet < 0 || octet > 255) return ''
  return String(9900 + octet)
}

interface InstallFailure {
  address: string
  error: string
}

// v3.5.0 connection page: true one-click flow. No IP / name boxes, no
// "install APK after connecting" checkbox on this page. The device IP comes
// from the USB-attached phone's Wi-Fi address (auto-detected) or from a
// saved device; the port is derived (9900 + last octet) in one-click mode.
// Auto-install still applies from the saved setting, without a checkbox here.
export function ConnectionPanel() {
  const t = useT()
  const { devices, activeSerial } = useDeviceStore()
  const [ip, setIp] = useState('')
  const [ipDetecting, setIpDetecting] = useState(false)
  const [port, setPort] = useState('5555')
  const [history, setHistory] = useState<WirelessHistoryEntry[]>([])
  const [selectedAddress, setSelectedAddress] = useState('')
  const [enabling, setEnabling] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  // One-click (auto-port) is the default mode on open.
  const [autoPort, setAutoPort] = useState(true)
  const [backingToUsb, setBackingToUsb] = useState(false)
  // Auto-install settings are still honoured from the saved preference;
  // there is no checkbox for them on this page anymore.
  const [autoInstall, setAutoInstall] = useState(false)
  const [apkPath, setApkPath] = useState('')
  const [installing, setInstalling] = useState(false)
  const [installFailure, setInstallFailure] = useState<InstallFailure | null>(null)
  const wlanLookupSerial = useRef('')

  const hasUsbDevice = devices.some((d) => d.mode === 'adb' && d.state === 'device')
  const busy = connecting || disconnecting || backingToUsb || installing
  const computedPort = autoPortForIP(ip)

  const usbSerial =
    devices.find(
      (d) => d.serial === activeSerial && d.mode === 'adb' && !d.serial.includes(':'),
    )?.serial ??
    devices.find((d) => d.mode === 'adb' && d.state === 'device' && !d.serial.includes(':'))
      ?.serial ??
    ''

  const wirelessSerial =
    devices.find((d) => d.mode === 'adb' && d.serial.includes(':'))?.serial ?? ''

  useEffect(() => {
    let cancelled = false
    void getWirelessHistory()
      .then((entries) => {
        if (!cancelled) setHistory(entries)
      })
      .catch(() => {})
    void getAutoInstallSettings()
      .then((settings) => {
        if (cancelled) return
        setAutoInstall(settings.enabled)
        setApkPath(settings.apk_path)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Read the device IP from the USB-attached phone's wlan0 address.
  useEffect(() => {
    if (ip || !usbSerial || wlanLookupSerial.current === usbSerial) return
    wlanLookupSerial.current = usbSerial
    let cancelled = false
    setIpDetecting(true)
    void getDeviceWlanIP(usbSerial)
      .then((detected) => {
        if (cancelled) return
        if (detected) setIp((current) => current || detected)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIpDetecting(false)
      })
    return () => {
      cancelled = true
    }
  }, [ip, usbSerial])

  const handleEnable = async () => {
    setEnabling(true)
    try {
      const message = await enableWirelessTCPIP(port)
      toast.success(t('connection.toastWirelessEnabled'), { description: message })
    } catch (e) {
      toast.error(t('connection.toastWirelessEnableFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setEnabling(false)
    }
  }

  const maybeAutoInstall = async (address: string) => {
    if (!autoInstall || !apkPath.trim()) return
    setInstalling(true)
    try {
      const message = await installPackageToSerial(address, apkPath.trim(), true)
      toast.success(t('connection.toastApkInstalled'), { description: message })
    } catch (e) {
      setInstallFailure({
        address,
        error: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setInstalling(false)
    }
  }

  const handleReinstall = async () => {
    if (!installFailure) return
    const { address } = installFailure
    setInstalling(true)
    try {
      const message = await installPackageToSerial(address, apkPath.trim(), false)
      toast.success(t('connection.toastApkInstalled'), { description: message })
      setInstallFailure(null)
    } catch (e) {
      setInstallFailure({
        address,
        error: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setInstalling(false)
    }
  }

  const rememberDevice = async (address: string) => {
    const existing = history.find((saved) => saved.address.toLowerCase() === address.toLowerCase())
    const entry = { address, name: existing?.name || address }
    const next = [
      entry,
      ...history.filter((saved) => saved.address.toLowerCase() !== address.toLowerCase()),
    ]
    setHistory(next)
    setSelectedAddress(address)
    try {
      await saveWirelessHistory(next)
    } catch (e) {
      toast.error(t('connection.toastCouldNotSaveDevice'), {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  // Returns false when the connect fails (the toast already explains why),
  // so the one-click GlassActionButton can show its error state.
  const handleConnect = async (): Promise<boolean> => {
    if (!ip) {
      toast.error(t('connection.toastNoDevice'), { description: t('connection.toastNoDeviceHint') })
      return false
    }
    setConnecting(true)
    try {
      if (autoPort) {
        const result = await connectWirelessAutoPort(ip.trim(), usbSerial)
        toast.success(t('connection.toastConnected'), { description: result.message })
        setPort(String(result.port))
        await rememberDevice(result.address)
        await maybeAutoInstall(result.address)
      } else {
        const address = `${ip.trim()}:${port.trim()}`
        const message = await connectWireless(address)
        toast.success(t('connection.toastConnected'), { description: message })
        await rememberDevice(address)
        await maybeAutoInstall(address)
      }
      return true
    } catch (e) {
      toast.error(t('connection.toastConnectionFailed'), {
        description: `${e instanceof Error ? e.message : String(e)} — ${t('connection.toastConnectionFailedHint')}`,
      })
      return false
    } finally {
      setConnecting(false)
    }
  }

  // Disconnect also switches the phone back to wired/USB by default.
  const handleDisconnect = async () => {
    const address = wirelessSerial || selectedAddress || (ip ? `${ip.trim()}:${port.trim()}` : '')
    if (!address) {
      toast.error(t('connection.toastNoDevice'), { description: t('connection.toastNoDeviceHint') })
      return
    }
    setDisconnecting(true)
    try {
      const message = await disconnectWireless(address)
      toast.success(t('connection.toastDisconnected'), { description: message })
    } catch (e) {
      toast.error(t('connection.toastDisconnectionFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
      return
    } finally {
      setDisconnecting(false)
    }
    setBackingToUsb(true)
    try {
      const message = await backToUSBWireless(wirelessSerial)
      toast.success(t('connection.toastBackToUsb'), { description: message })
    } catch (e) {
      toast.error(t('connection.toastBackToUsbFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBackingToUsb(false)
    }
  }

  const handleBackToUsb = async () => {
    setBackingToUsb(true)
    try {
      const message = await backToUSBWireless(wirelessSerial)
      toast.success(t('connection.toastBackToUsb'), { description: message })
    } catch (e) {
      toast.error(t('connection.toastBackToUsbFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBackingToUsb(false)
    }
  }

  function loadSaved(address: string) {
    setSelectedAddress(address)
    const entry = history.find((saved) => saved.address === address)
    if (!entry) return
    const separator = address.lastIndexOf(':')
    if (separator > 0) {
      setIp(address.slice(0, separator))
      setPort(address.slice(separator + 1))
    }
  }

  const statusText = wirelessSerial
    ? t('connection.statusConnected', { address: wirelessSerial })
    : ip
      ? t('connection.statusDetected', { ip })
      : hasUsbDevice
        ? ipDetecting
          ? t('connection.statusReadingIp')
          : t('connection.statusNoWlanIp')
        : t('connection.statusNoUsb')

  return (
    <div className="m3-surface flex h-full flex-col justify-between p-5">
      <VStack gap={4}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <HStack gap={2} vAlign="center">
            <IconWifi size={18} stroke={1.75} className="text-[var(--color-text-secondary)]" />
            <Heading level={2} weight="semibold">{t('connection.wirelessConnection')}</Heading>
          </HStack>

          <HStack gap={2} vAlign="center" wrap="wrap">
            {/* Mode switch maps onto the existing autoPort state: auto = one-click
                auto-port flow, manual = fixed-port flow. */}
            <GlassTabs
              options={[
                { value: 'auto', label: t('connection.oneClick') },
                { value: 'manual', label: t('connection.manual') },
              ]}
              value={autoPort ? 'auto' : 'manual'}
              onValueChange={(value) => setAutoPort(value === 'auto')}
              aria-label={t('connection.connectionMode')}
              size="lg"
            />

          {history.length > 0 && (
            // shortcut: native select, Astryx Selector uses popover positioning that is unreliable in WebKitGTK.
            <select
              aria-label={t('connection.savedDevices')}
              value={selectedAddress}
              onChange={(event) => loadSaved(event.target.value)}
              disabled={busy}
              className="h-9 max-w-[220px] rounded-lg bg-[var(--color-surface-inset)] px-2.5 text-[14px] text-[var(--color-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
            >
              <option value="">{t('connection.savedDevices')}</option>
              {history.map((entry) => (
                <option key={entry.address} value={entry.address}>
                  {entry.name} ({entry.address})
                </option>
              ))}
            </select>
          )}
          </HStack>
        </div>

        {/* Connection status, shown directly instead of an IP box. */}
        <Text type="body" color="secondary">
          {statusText}
        </Text>

        {/* One-click prerequisites (user request 2026-12-14): shown
            until the wireless connection is up, then gone. */}
        {autoPort && !wirelessSerial && (
          <Text type="body" color="secondary">
            {t('connection.oneClickHint')}
          </Text>
        )}

        {/* One shared grid for the whole form so every box aligns:
            column 1 is the device address display; columns 2-3 are equal
            action columns (Port / Connect / Disconnect / Back to USB all
            share these widths). */}
        <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_148px_148px]">
          {/* 48px to match the Connect button (user report 2026-12-14):
              stretching the glass action button instead blew its Wi-Fi
              droplet up into a detached circle, so the box shrinks. */}
          <div className="flex h-12 flex-col justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-background-card)] px-4 py-2">
            <p className="text-[13px] font-medium leading-4 text-[var(--color-text-secondary)]">
              {t('connection.deviceAddress')}
            </p>
            <code className="block truncate font-mono text-[14px] leading-4 text-[var(--color-text-primary)]">
              {wirelessSerial ||
                (ip
                  ? autoPort
                    ? computedPort
                      ? `${ip}:${computedPort}`
                      : ip
                    : `${ip}:${port.trim() || '5555'}`
                  : '—')}
            </code>
          </div>
          {autoPort ? (
            /* One-click mode: port is derived from the IP, no Port box and
               no Activate TCP/IP (the connect flow enables the listener).
               Connect spans both action columns so it stays prominent.
               The screen's one GlassActionButton: its pending state comes
               from the connect promise, its error state from a false
               return; resetKey drops it back to idle when the connection
               changes. The sweep is the app's only one (2026-12-12):
               route changes switch plainly; a successful one-click
               connect earns the band, paler and narrower than the old
               route sweep. Failure lets the page go, error toast as
               before. */
            <GlassActionButton
              material="tinted"
              size="lg"
              icon={<IconWifi size={16} stroke={1.75} />}
              onAction={async () => {
                if (!(await handleConnect())) {
                  throw new Error(t('connection.toastConnectionFailed'))
                }
              }}
              sweep={{
                colors: ['#6653ca', '#8b7ae0', '#b3a6f2', '#e6e1fb'],
                tune: { gather: 700, wake: 320, dots: 0, line: 18 },
              }}
              resetKey={wirelessSerial || 'none'}
              disabled={!ip || disconnecting || backingToUsb}
              className="w-full bg-[var(--color-accent)] text-[var(--color-on-accent)] sm:col-span-2"
            >
              {t('connection.connect')}
            </GlassActionButton>
          ) : (
            <>
              <TextInput
                label={t('connection.port')}
                placeholder="5555"
                value={port}
                onChange={setPort}
                isDisabled={busy}
                size="lg"
              />
              <GlassButton
                material="tinted"
                size="lg"
                icon={<IconWifi size={16} stroke={1.75} />}
                iconPosition="start"
                disabled={busy || !ip}
                onClick={() => void handleConnect()}
                className="w-full self-end bg-[var(--color-accent)] text-[var(--color-on-accent)]"
              >
                {t('connection.connectIp')}
              </GlassButton>
            </>
          )}

          {autoPort ? (
            <div className="sm:col-span-3">
              <Text type="body" color="secondary">
                {t('connection.autoPortHint', {
                  derived: computedPort ? t('connection.autoPortDerived', { port: computedPort }) : '',
                })}
              </Text>
            </div>
          ) : (
            <>
              {/* Manual mode: listener enabled via Activate TCP/IP, aligned
                  under the Port + Connect columns. */}
              <div className="sm:col-start-2 sm:col-span-2">
                <GlassButton
                  tint={GLASS_REGULAR_TINT}
                  size="lg"
                  icon={<IconUsb size={16} stroke={1.75} />}
                  iconPosition="start"
                  disabled={enabling || !hasUsbDevice}
                  onClick={handleEnable}
                  className="w-full"
                >
                  {t('connection.activateTcpip')}
                </GlassButton>
              </div>
              <div className="sm:col-span-3">
                <Text type="body" color="secondary">
                  {t('connection.tcpipHint', { port: port.trim() || '5555' })}
                </Text>
              </div>
            </>
          )}

          {/* Disconnect also switches the phone back to wired/USB by
              default. The pair sits in the shared grid's action columns
              (2026-12-12, audit #15): 148 px each, the same total width
              as Connect above, instead of a full-width row wider than
              the primary action. Separate regular glass pills, 48 px
              (lg); each keeps its own disabled condition. */}
          <div className="grid grid-cols-2 gap-3 sm:col-start-2 sm:col-span-2">
            <GlassButton
              tint={GLASS_REGULAR_TINT}
              size="lg"
              icon={<IconPlugConnected size={16} stroke={1.75} />}
              iconPosition="start"
              disabled={busy || (!wirelessSerial && !selectedAddress && !ip)}
              onClick={handleDisconnect}
              title={t('connection.disconnectHint')}
              className="w-full min-w-0"
            >
              {t('connection.disconnect')}
            </GlassButton>
            <GlassButton
              tint={GLASS_REGULAR_TINT}
              size="lg"
              icon={<IconUsb size={16} stroke={1.75} />}
              iconPosition="start"
              disabled={busy || (!wirelessSerial && !hasUsbDevice)}
              onClick={handleBackToUsb}
              className="w-full min-w-0"
            >
              {t('connection.backToUsb')}
            </GlassButton>
          </div>
        </div>
      </VStack>

      <GlassDialog
        open={installFailure !== null}
        onOpenChange={(open) => {
          if (!open) setInstallFailure(null)
        }}
      >
        <GlassDialogContent>
          <GlassDialogIcon className="text-[var(--color-text-warning)]">
            <IconAlertTriangle size={24} stroke={1.75} />
          </GlassDialogIcon>
          <GlassDialogTitle>{t('connection.apkInstallFailed')}</GlassDialogTitle>
          <GlassDialogDescription>
            {t('connection.apkInstallFailedHint')}
          </GlassDialogDescription>

          <div className="rounded-xl bg-[var(--color-background-muted)]/50 px-4 py-2.5">
            <p className="text-[14px] font-medium text-[var(--color-text-secondary)]">
              {t('connection.installError')}
            </p>
            <code className="mt-1 block break-all font-mono text-[13px] text-[var(--color-text-primary)]">
              {installFailure?.error}
            </code>
          </div>

          <GlassDialogFooter>
            <GlassDialogClose>{t('common.dismiss')}</GlassDialogClose>
            {/* Plain GlassButton, not a Close part: on a reinstall failure
                the dialog must stay open showing the new error. */}
            <GlassButton
              material="tinted"
              size="md"
              icon={<IconDownload size={16} stroke={1.75} />}
              iconPosition="start"
              disabled={installing}
              onClick={handleReinstall}
              className="bg-[var(--color-accent)] text-[var(--color-on-accent)]"
            >
              {t('common.reinstall')}
            </GlassButton>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  )
}
