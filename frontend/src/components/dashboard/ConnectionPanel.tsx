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
  const [autoPort, setAutoPort] = useState(false)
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
      toast.success('Wireless mode enabled', { description: message })
    } catch (e) {
      toast.error('Could not enable wireless mode', {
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
      toast.success('APK installed', { description: message })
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
      toast.success('APK installed', { description: message })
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
      toast.error('Could not save device', {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  const handleConnect = async () => {
    if (!ip) {
      toast.error('IP address is required')
      return
    }
    setConnecting(true)
    try {
      if (autoPort) {
        const result = await connectWirelessAutoPort(ip.trim(), usbSerial)
        toast.success('Device connected', { description: result.message })
        setPort(String(result.port))
        await rememberDevice(result.address)
        await maybeAutoInstall(result.address)
      } else {
        const address = `${ip.trim()}:${port.trim()}`
        const message = await connectWireless(address)
        toast.success('Device connected', { description: message })
        await rememberDevice(address)
        await maybeAutoInstall(address)
      }
    } catch (e) {
      toast.error('Connection failed', {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    if (!ip) {
      toast.error('IP address is required')
      return
    }
    setDisconnecting(true)
    try {
      const address = `${ip.trim()}:${port.trim()}`
      const message = await disconnectWireless(address)
      toast.success('Device disconnected', { description: message })
    } catch (e) {
      toast.error('Disconnection failed', {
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
      toast.success('Back to USB', { description: message })
    } catch (e) {
      toast.error('Could not switch back to USB', {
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
            <Heading level={2} weight="semibold">Wireless connection</Heading>
          </HStack>

          <HStack gap={2} vAlign="center" wrap="wrap">
            {/* Mode switch maps onto the existing autoPort state: auto = one-click
                auto-port flow, manual = fixed-port flow. */}
            <SegmentedControl
              value={autoPort ? 'auto' : 'manual'}
              onChange={(value) => setAutoPort(value === 'auto')}
              label="Connection mode"
              isDisabled={busy}
            >
              <SegmentedControlItem value="auto" label="一键连接" />
              <SegmentedControlItem value="manual" label="手动连接" />
            </SegmentedControl>

          {history.length > 0 && (
            // shortcut: native select, Astryx Selector uses popover positioning that is unreliable in WebKitGTK.
            <select
              aria-label="Saved wireless devices"
              value={selectedAddress}
              onChange={(event) => loadSaved(event.target.value)}
              disabled={busy}
              className="h-9 max-w-[220px] rounded-lg bg-[var(--color-surface-inset)] px-2.5 text-[14px] text-[var(--color-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
            >
              <option value="">Saved devices</option>
              {history.map((entry) => (
                <option key={entry.address} value={entry.address}>
                  {entry.name} ({entry.address})
                </option>
              ))}
            </select>
          )}
          </HStack>
        </div>

        <VStack gap={3}>
          {autoPort ? (
            <>
              {/* One-click mode: port is derived from the IP, no Port box and
                  no Activate TCP/IP (the connect flow enables the listener). */}
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <TextInput
                  label="Device IP"
                  placeholder="Device IP (e.g. 192.168.1.5)"
                  value={ip}
                  onChange={(value) => {
                    setIp(value)
                    setSelectedAddress('')
                  }}
                  isDisabled={busy}
                  size="lg"
                />
                <Button
                  label="Connect"
                  icon={<IconWifi size={16} stroke={1.75} />}
                  variant="primary"
                  size="lg"
                  isLoading={connecting || installing}
                  isDisabled={busy || !ip}
                  onClick={handleConnect}
                />
              </div>

              <Text type="body" color="secondary">
                Auto port: 9900 + IP last octet{computedPort ? ` (this IP → ${computedPort})` : ''},
                retries next 3 ports and enables the listener automatically.
              </Text>
            </>
          ) : (
            <>
              {/* Manual mode: fixed port, listener enabled via Activate TCP/IP. */}
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_110px_auto]">
                <TextInput
                  label="Device IP"
                  placeholder="Device IP (e.g. 192.168.1.5)"
                  value={ip}
                  onChange={(value) => {
                    setIp(value)
                    setSelectedAddress('')
                  }}
                  isDisabled={busy}
                  size="lg"
                />
                <TextInput
                  label="Port"
                  placeholder="5555"
                  value={port}
                  onChange={setPort}
                  isDisabled={busy}
                  size="lg"
                />
                <Button
                  label="Connect IP"
                  icon={<IconWifi size={16} stroke={1.75} />}
                  variant="primary"
                  size="lg"
                  isLoading={connecting || installing}
                  isDisabled={busy || !ip}
                  onClick={handleConnect}
                />
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <Button
                  label="Activate TCP/IP"
                  icon={<IconUsb size={16} stroke={1.75} />}
                  variant="secondary"
                  isLoading={enabling}
                  isDisabled={!hasUsbDevice}
                  onClick={handleEnable}
                />
              </div>

              <Text type="body" color="secondary">
                Activate TCP/IP enables the wireless listener on port {port.trim() || '5555'} while connected by cable.
              </Text>
            </>
          )}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <CheckboxInput
              value={autoInstall}
              onChange={setAutoInstall}
              size="sm"
              label="Install APK after connecting"
              isDisabled={busy}
            />
          </div>

          {autoInstall && (
            <TextInput
              label="APK path"
              placeholder="APK path (e.g. E:\ShowPattern\app.apk)"
              value={apkPath}
              onChange={setApkPath}
              isDisabled={busy}
              size="lg"
            />
          )}

          {/* Common to both modes: saved-device name + disconnect actions. */}
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[180px] flex-1">
              <TextInput
                label="Name"
                placeholder="Device name (optional)"
                value={deviceName}
                onChange={setDeviceName}
                isDisabled={busy}
                size="lg"
              />
            </div>
            <HStack gap={2} className="shrink-0" wrap="wrap">
              <Button
                label="Disconnect"
                icon={<IconPlugConnected size={16} stroke={1.75} />}
                variant="secondary"
                isLoading={disconnecting}
                isDisabled={busy || !ip}
                onClick={handleDisconnect}
              />
              <Button
                label="Back to USB"
                icon={<IconUsb size={16} stroke={1.75} />}
                variant="secondary"
                isLoading={backingToUsb}
                isDisabled={busy || (!wirelessSerial && !hasUsbDevice)}
                onClick={handleBackToUsb}
              />
            </HStack>
          </div>
        </VStack>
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
                  APK install failed
                </span>
              }
              subtitle={
                <span className="block whitespace-normal break-words text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
                  If the error says the signatures do not match, uninstall the old version
                  first, then reinstall.
                </span>
              }
            />
          </div>

          <div className="space-y-4 px-7 py-5">
            <div className="rounded-xl bg-[var(--color-background-muted)]/50 px-4 py-2.5">
              <p className="text-[12px] font-medium uppercase tracking-wide text-[var(--color-text-secondary)]">
                Install error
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
              label="Dismiss"
            />
            <Button
              variant="primary"
              className="h-11 rounded-xl px-5 text-[14px] font-semibold"
              icon={<IconDownload size={16} stroke={1.75} />}
              isLoading={installing}
              onClick={handleReinstall}
              label="Reinstall"
            />
          </div>
        </motion.div>
      </Dialog>
    </div>
  )
}
