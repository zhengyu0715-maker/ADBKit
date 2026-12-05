import { useState, useEffect } from 'react'
import {
  IconPower,
  IconCamera,
  IconWifi,
  IconClock,
  IconDeviceMobile,
  IconGauge,
  IconPalette,
  IconTerminal2,
  IconFolderOpen,
  IconPlayerPlay,
  IconEye,
  IconWaveSine,
  IconAspectRatio,
  IconShieldLock,
  IconPencil,
  IconTrash,
  IconCheck,
  IconX,
  IconDownload,
} from '@tabler/icons-react'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { TabList, Tab } from '@astryxdesign/core/TabList'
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
import { getBatTabs, addBatTab, renameBatTab, deleteBatTab, runBatFile } from '@/services/customCmdService'
import { selectSaveFile, selectBatFiles } from '@/services/fileService'
import { installPackageToSerial, selectApkFile } from '@/services/packageService'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import type { BatEntry, BatRunResult, BatTabView, PerformanceSnapshot } from '@/lib/types'

interface DeviceInspectorProps {
  snapshot: PerformanceSnapshot | null
  monitorError: string | null
  onRename: () => void
}

function StatCard({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="m3-inset flex h-full flex-col gap-2 p-4 focus-within:outline-2 focus-within:outline-[var(--color-accent)]">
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
  const [batTabs, setBatTabs] = useState<BatTabView[]>([])
  const [activeBatTabId, setActiveBatTabId] = useState('')
  const [batImporting, setBatImporting] = useState(false)
  const [renamingTab, setRenamingTab] = useState(false)
  const [tabNameDraft, setTabNameDraft] = useState('')
  const [runningBat, setRunningBat] = useState<string | null>(null)
  const [batOutput, setBatOutput] = useState<BatRunResult | null>(null)
  void monitorError
  void onRename

  useEffect(() => {
    let cancelled = false
    void getBatTabs()
      .then((tabs) => {
        if (cancelled) return
        setBatTabs(tabs)
        if (tabs.length > 0) setActiveBatTabId(tabs[0].id)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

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

  const activeBatTab = batTabs.find((tab) => tab.id === activeBatTabId) ?? batTabs[0]

  async function handleImportBatFiles() {
    const files = await selectBatFiles()
    if (files.length === 0) return
    setBatImporting(true)
    setBatOutput(null)
    try {
      const tab = await addBatTab(files)
      setBatTabs((prev) => [...prev, tab])
      setActiveBatTabId(tab.id)
      setRenamingTab(false)
      toast.success(t('devices.toastImported'), { description: t('devices.toastTabCreated', { name: tab.name }) })
    } catch (e) {
      toast.error(t('devices.toastImportFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setBatImporting(false)
    }
  }

  async function handleRenameBatTab() {
    if (!activeBatTab || !tabNameDraft.trim()) return
    try {
      await renameBatTab(activeBatTab.id, tabNameDraft.trim())
      setBatTabs((prev) => prev.map((tab) => (tab.id === activeBatTab.id ? { ...tab, name: tabNameDraft.trim() } : tab)))
      setRenamingTab(false)
    } catch (e) {
      toast.error(t('devices.toastRenameFailed'), { description: e instanceof Error ? e.message : String(e) })
    }
  }

  async function handleDeleteBatTab() {
    if (!activeBatTab) return
    try {
      await deleteBatTab(activeBatTab.id)
      const remaining = batTabs.filter((tab) => tab.id !== activeBatTab.id)
      setBatTabs(remaining)
      setActiveBatTabId(remaining[0]?.id ?? '')
      setRenamingTab(false)
      setBatOutput(null)
      toast.success(t('devices.toastTabDeleted'), { description: t('devices.toastTabRemoved', { name: activeBatTab.name }) })
    } catch (e) {
      toast.error(t('devices.toastDeleteFailed'), { description: e instanceof Error ? e.message : String(e) })
    }
  }

  async function handleRunBat(entry: BatEntry) {
    if (!activeSerial) return
    setRunningBat(entry.name)
    try {
      const result = await runBatFile(activeSerial, entry.path)
      setBatOutput(result)
      if (result.success) {
        toast.success(t('devices.toastDispatched', { name: entry.name }), { description: t('devices.toastCommandsFinished', { count: result.results.length }) })
      } else {
        toast.error(t('devices.toastFinishedErrors', { name: entry.name }), { description: t('devices.toastSeeOutput') })
      }
    } catch (e) {
      toast.error(t('devices.toastRunFailed', { name: entry.name }), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setRunningBat(null)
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
          <Button label={t('common.refresh')} variant="secondary" isLoading={refreshing} onClick={refreshDevices} />
        </HStack>
      </div>

      {snapshot && (
        <div className="m3-surface p-5">
          <VStack gap={4}>
            <HStack gap={2} vAlign="center">
              <IconDeviceMobile size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
              <Heading level={2} weight="semibold">{t('devices.display')}</Heading>
            </HStack>
            {/* Six equal cards in a symmetric 3x2 grid; Color mode is the
                sixth card, same height as the stat cards. */}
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
              <div className="m3-inset flex h-full flex-col gap-2 p-4 focus-within:outline-2 focus-within:outline-[var(--color-accent)]">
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
                    <Button
                      key={mode}
                      label={label}
                      tooltip={label}
                      variant={displayStatus?.colorModeValue === Number(mode) ? 'primary' : 'secondary'}
                      size="sm"
                      className="w-full px-1"
                      isLoading={colorBusy}
                      isDisabled={colorBusy}
                      onClick={() => handleColorMode(mode)}
                    >
                      {/* Smaller visible text so long labels (Professional)
                          fit the card without truncating; the full label
                          stays as the accessible name + tooltip. */}
                      <span className="text-[12px] leading-none">{label}</span>
                    </Button>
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
            Reboot actions live on the Dashboard. */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          <Button label={t('devices.power')} icon={<IconPower size={16} stroke={1.75} />} variant="secondary" className="w-full" onClick={handlePowerToggle} isLoading={powerBusy} isDisabled={busy || powerBusy} />
          <Button label={t('devices.screenshot')} icon={<IconCamera size={16} stroke={1.75} />} variant="secondary" className="w-full" onClick={handleScreenshot} isDisabled={busy} />
          <Button label={t('devices.refreshOverlay')} icon={<IconGauge size={16} stroke={1.75} />} variant="secondary" className="w-full" onClick={handleOverlayToggle} isDisabled={busy} />
          <Button label={t('devices.root')} icon={<IconShieldLock size={16} stroke={1.75} />} variant="secondary" className="w-full" onClick={handleVivoRoot} isLoading={rootBusy} isDisabled={busy || rootBusy} />
          <Button label={t('devices.installApk')} icon={<IconDownload size={16} stroke={1.75} />} variant="secondary" className="w-full" onClick={handleInstallApk} isLoading={installingApk} isDisabled={busy || installingApk} />
        </div>
      </div>

      {snapshot && (
        <div className="m3-surface p-5">
          <VStack gap={4}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <IconTerminal2 size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
              <Heading level={2} weight="semibold">{t('devices.customCommands')}</Heading>
              <HStack gap={2} className="ml-auto" wrap="wrap">
                <Button
                  label={t('devices.importBatFiles')}
                  icon={<IconFolderOpen size={16} stroke={1.75} />}
                  variant="secondary"
                  size="sm"
                  isLoading={batImporting}
                  isDisabled={batImporting}
                  onClick={handleImportBatFiles}
                />
                {activeBatTab && !renamingTab && (
                  <>
                    <Button
                      label={t('devices.renameTab')}
                      icon={<IconPencil size={16} stroke={1.75} />}
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setTabNameDraft(activeBatTab.name)
                        setRenamingTab(true)
                      }}
                    />
                    <Button
                      label={t('devices.deleteTab')}
                      icon={<IconTrash size={16} stroke={1.75} />}
                      variant="ghost"
                      size="sm"
                      onClick={handleDeleteBatTab}
                    />
                  </>
                )}
              </HStack>
            </HStack>

            {renamingTab && activeBatTab && (
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[220px] flex-1">
                  <TextInput
                    label={t('devices.tabName')}
                    value={tabNameDraft}
                    onChange={setTabNameDraft}
                    size="lg"
                  />
                </div>
                <HStack gap={2} className="shrink-0">
                  <Button
                    label={t('common.save')}
                    icon={<IconCheck size={16} stroke={1.75} />}
                    variant="secondary"
                    isDisabled={!tabNameDraft.trim()}
                    onClick={handleRenameBatTab}
                  />
                  <Button
                    label={t('common.cancel')}
                    icon={<IconX size={16} stroke={1.75} />}
                    variant="ghost"
                    onClick={() => setRenamingTab(false)}
                  />
                </HStack>
              </div>
            )}

            {batTabs.length === 0 ? (
              <Text type="body" color="secondary">
                {t('devices.importHint')}
              </Text>
            ) : (
              <>
                <TabList
                  value={activeBatTab?.id ?? ''}
                  onChange={(value) => {
                    setActiveBatTabId(value)
                    setRenamingTab(false)
                    setBatOutput(null)
                  }}
                  size="sm"
                >
                  {batTabs.map((tab) => (
                    <Tab key={tab.id} value={tab.id} label={tab.name} />
                  ))}
                </TabList>

                {activeBatTab && activeBatTab.groups.length === 0 && (
                  <Text type="body" color="secondary">{t('devices.noBatFiles')}</Text>
                )}
                {activeBatTab?.groups.map((group) => (
                  <VStack key={group.name} gap={2}>
                    <Text type="body" color="secondary">{group.name}</Text>
                    <HStack gap={2} wrap="wrap">
                      {group.entries.map((entry) => (
                        <Button
                          key={entry.path}
                          label={entry.name}
                          icon={<IconPlayerPlay size={16} stroke={1.75} />}
                          variant="secondary"
                          isLoading={runningBat === entry.name}
                          isDisabled={runningBat !== null || !activeSerial || entry.commandCount === 0}
                          onClick={() => handleRunBat(entry)}
                        />
                      ))}
                    </HStack>
                  </VStack>
                ))}
              </>
            )}

            {batOutput && (
              <div className="m3-inset max-h-72 overflow-auto p-4">
                <div className="flex flex-col gap-3 font-mono text-[13px]">
                  {batOutput.results.map((result, index) => (
                    <div key={`${result.command}-${index}`} className="flex flex-col gap-1">
                      <p className="break-all text-[var(--color-text-primary)]">$ {result.command}</p>
                      {result.stdout && (
                        <pre className="whitespace-pre-wrap break-all text-[var(--color-text-secondary)]">{result.stdout}</pre>
                      )}
                      {result.stderr && (
                        <pre className="whitespace-pre-wrap break-all text-[var(--color-error)]">{result.stderr}</pre>
                      )}
                      <p className={result.exitCode === 0 ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-error)]'}>
                        exit {result.exitCode}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </VStack>
        </div>
      )}

    </VStack>
  )
}
