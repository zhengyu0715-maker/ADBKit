import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  IconWifi,
  IconUsb,
  IconPlugConnected,
  IconAlertTriangle,
  IconDownload,
} from '@tabler/icons-react'
import { Button } from '@astryxdesign/core/Button'
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Heading } from '@astryxdesign/core/Heading'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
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
  saveAutoInstallSettings,
} from '@/services/deviceService'
import { installPackageToSerial } from '@/services/packageService'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useT } from '@/lib/i18n'
import type { WirelessHistoryEntry } from '@/lib/types'
import { toast } from '@/lib/toast'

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

export function ConnectionPanel() {
  const t = useT()
  const { devices, activeSerial } = useDeviceStore()
  const reduced = useReducedMotion()
  const [ip, setIp] = useState('')
  const [port, setPort] = useState('5555')
  const [deviceName, setDeviceName] = useState('')
  const [history, setHistory] = useState<WirelessHistoryEntry[]>([])
  const [selectedAddress, setSelectedAddress] = useState('')
  const [enabling, setEnabling] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  // One-click (auto-port) is the default mode on open.
  const [autoPort, setAutoPort] = useState(true)
  const [backingToUsb, setBackingToUsb] = useState(false)
  const [autoInstall, setAutoInstall] = useState(false)
  const [apkPath, setApkPath] = useState('')
  const [installing, setInstalling] = useState(false)
  const [installFailure, setInstallFailure] = useState<InstallFailure | null>(null)
  const [settingsLoaded, setSettingsLoaded] = useState(false)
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
        setSettingsLoaded(true)
      })
      .catch(() => {
        if (!cancelled) setSettingsLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Persist auto-install settings (debounced so typing a path does not
  // write on every keystroke).
  useEffect(() => {
    if (!settingsLoaded) return
    const timer = window.setTimeout(() => {
      void saveAutoInstallSettings({ enabled: autoInstall, apk_path: apkPath }).catch(() => {})
    }, 600)
    return () => window.clearTimeout(timer)
  }, [autoInstall, apkPath, settingsLoaded])

  // Pre-fill the device IP from the USB-attached phone's wlan0 address.
  useEffect(() => {
    if (ip || !usbSerial || wlanLookupSerial.current === usbSerial) return
    wlanLookupSerial.current = usbSerial
    void getDeviceWlanIP(usbSerial)
      .then((detected) => {
        if (detected) setIp((current) => current || detected)
      })
      .catch(() => {})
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
    const entry = { address, name: deviceName.trim() || address }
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

  const handleConnect = async () => {
    if (!ip) {
      toast.error(t('connection.toastIpRequired'))
      return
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
    } catch (e) {
      toast.error(t('connection.toastConnectionFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    if (!ip) {
      toast.error(t('connection.toastIpRequired'))
      return
    }
    setDisconnecting(true)
    try {
      const address = `${ip.trim()}:${port.trim()}`
      const message = await disconnectWireless(address)
      toast.success(t('connection.toastDisconnected'), { description: message })
    } catch (e) {
      toast.error(t('connection.toastDisconnectionFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setDisconnecting(false)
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
    setDeviceName(entry.name)
  }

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
            <SegmentedControl
              value={autoPort ? 'auto' : 'manual'}
              onChange={(value) => setAutoPort(value === 'auto')}
              label={t('connection.connectionMode')}
              isDisabled={busy}
            >
              <SegmentedControlItem value="auto" label={t('connection.oneClick')} />
              <SegmentedControlItem value="manual" label={t('connection.manual')} />
            </SegmentedControl>

          {history.length > 0 && (
            // shortcut: native select, Astryx Selector uses popover positioning that is unreliable in WebKitGTK.
            <select
              aria-label={t('connection.savedDevices')}
              value={selectedAddress}
              onChange={(event) => loadSaved(event.target.value)}
              disabled={busy}
              className="h-9 max-w-[220px] rounded-lg bg-[var(--color-surface-inset)] px-2.5 text-[14px] text-[var(--color-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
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

        {/* One shared grid for the whole form so every box aligns:
            column 1 is the flexible input column (Device IP / Name share
            it, same width and left edge); columns 2-3 are equal action
            columns (Port / Connect / Disconnect / Back to USB all share
            these widths). */}
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_148px_148px]">
          <TextInput
            label={t('connection.deviceIp')}
            placeholder={t('connection.deviceIpPlaceholder')}
            value={ip}
            onChange={(value) => {
              setIp(value)
              setSelectedAddress('')
            }}
            isDisabled={busy}
            size="lg"
          />
          {autoPort ? (
            /* One-click mode: port is derived from the IP, no Port box and
               no Activate TCP/IP (the connect flow enables the listener).
               Connect spans both action columns so it stays prominent. */
            <Button
              label={t('connection.connect')}
              icon={<IconWifi size={16} stroke={1.75} />}
              variant="primary"
              size="lg"
              className="w-full sm:col-span-2"
              isLoading={connecting || installing}
              isDisabled={busy || !ip}
              onClick={handleConnect}
            />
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
              <Button
                label={t('connection.connectIp')}
                icon={<IconWifi size={16} stroke={1.75} />}
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={connecting || installing}
                isDisabled={busy || !ip}
                onClick={handleConnect}
              />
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
                <Button
                  label={t('connection.activateTcpip')}
                  icon={<IconUsb size={16} stroke={1.75} />}
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  isLoading={enabling}
                  isDisabled={!hasUsbDevice}
                  onClick={handleEnable}
                />
              </div>
              <div className="sm:col-span-3">
                <Text type="body" color="secondary">
                  {t('connection.tcpipHint', { port: port.trim() || '5555' })}
                </Text>
              </div>
            </>
          )}

          {/* Common to both modes: saved-device name + disconnect actions. */}
          <TextInput
            label={t('connection.name')}
            placeholder={t('connection.deviceNameOptional')}
            value={deviceName}
            onChange={setDeviceName}
            isDisabled={busy}
            size="lg"
          />
          <Button
            label={t('connection.disconnect')}
            icon={<IconPlugConnected size={16} stroke={1.75} />}
            variant="secondary"
            size="lg"
            className="w-full"
            isLoading={disconnecting}
            isDisabled={busy || !ip}
            onClick={handleDisconnect}
          />
          <Button
            label={t('connection.backToUsb')}
            icon={<IconUsb size={16} stroke={1.75} />}
            variant="secondary"
            size="lg"
            className="w-full"
            isLoading={backingToUsb}
            isDisabled={busy || (!wirelessSerial && !hasUsbDevice)}
            onClick={handleBackToUsb}
          />

          <div className="sm:col-span-3">
            <CheckboxInput
              value={autoInstall}
              onChange={setAutoInstall}
              label={t('connection.installApkAfterConnecting')}
              isDisabled={busy}
            />
          </div>

          {autoInstall && (
            <div className="sm:col-span-3">
              <TextInput
                label={t('connection.apkPath')}
                placeholder={t('connection.apkPathPlaceholder')}
                value={apkPath}
                onChange={setApkPath}
                isDisabled={busy}
                size="lg"
              />
            </div>
          )}
        </div>
      </VStack>

      <Dialog
        isOpen={installFailure !== null}
        onOpenChange={(open) => {
          if (!open) setInstallFailure(null)
        }}
        width={520}
        padding={0}
        className="dashboard-scale overflow-hidden rounded-2xl"
      >
        <motion.div
          initial={reduced ? false : { opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <div className="flex items-start gap-4 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] px-7 pb-5 pt-7">
            <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]">
              <IconAlertTriangle size={24} stroke={1.75} />
            </div>
            <DialogHeader
              className="min-w-0 flex-1 space-y-1.5 text-left"
              title={
                <span className="block whitespace-normal text-[20px] font-bold leading-snug tracking-tight text-[var(--color-text-primary)]">
                  {t('connection.apkInstallFailed')}
                </span>
              }
              subtitle={
                <span className="block whitespace-normal break-words text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
                  {t('connection.apkInstallFailedHint')}
                </span>
              }
            />
          </div>

          <div className="space-y-4 px-7 py-5">
            <div className="rounded-xl bg-[var(--color-background-muted)]/50 px-4 py-2.5">
              <p className="text-[12px] font-medium uppercase tracking-wide text-[var(--color-text-secondary)]">
                {t('connection.installError')}
              </p>
              <code className="mt-1 block break-all font-mono text-[13px] text-[var(--color-text-primary)]">
                {installFailure?.error}
              </code>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border/40 bg-[var(--color-background-muted)]/50 px-7 py-4">
            <Button
              variant="ghost"
              className="h-11 rounded-xl px-5 text-[14px] font-semibold"
              onClick={() => setInstallFailure(null)}
              isDisabled={installing}
              label={t('common.dismiss')}
            />
            <Button
              variant="primary"
              className="h-11 rounded-xl px-5 text-[14px] font-semibold"
              icon={<IconDownload size={16} stroke={1.75} />}
              isLoading={installing}
              onClick={handleReinstall}
              label={t('common.reinstall')}
            />
          </div>
        </motion.div>
      </Dialog>
    </div>
  )
}
