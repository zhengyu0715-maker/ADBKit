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
  IconSettings,
} from '@tabler/icons-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { Switch } from '@astryxdesign/core/Switch'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { TabList, Tab } from '@astryxdesign/core/TabList'
import { FloatWindowPicker } from '@/components/devices/FloatWindowPicker'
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
import {
  getFloatSelection,
  setFloatSelection as saveFloatSelection,
  showFloatWindow,
  hideFloatWindow,
  isFloatWindowVisible,
  onFloatWindowShown,
  onFloatWindowHidden,
  type FloatSelectionView,
} from '@/services/floatWindowService'
import { selectSaveFile, selectBatFiles } from '@/services/fileService'
import { installPackageToSerial, selectApkFile } from '@/services/packageService'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import type { BatEntry, BatRunResult, BatTabView, PerformanceSnapshot } from '@/lib/types'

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
  const [batTabs, setBatTabs] = useState<BatTabView[]>([])
  const [activeBatTabId, setActiveBatTabId] = useState('')
  const [batImporting, setBatImporting] = useState(false)
  const [renamingTab, setRenamingTab] = useState(false)
  const [tabNameDraft, setTabNameDraft] = useState('')
  const [runningBat, setRunningBat] = useState<string | null>(null)
  const [batOutput, setBatOutput] = useState<BatRunResult | null>(null)
  const [floatOn, setFloatOn] = useState(false)
  const [floatPickerOpen, setFloatPickerOpen] = useState(false)
  const [floatSelection, setFloatSelection] = useState<FloatSelectionView | null>(null)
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

  // Floating window: load the saved selection and keep the switch in sync
  // with the real window state (it can also be closed from its own close
  // control, which reports back via window events).
  useEffect(() => {
    let cancelled = false
    void getFloatSelection()
      .then((selection) => {
        if (!cancelled && selection.tabId && selection.paths.length > 0) {
          setFloatSelection(selection)
        }
      })
      .catch(() => {})
    void isFloatWindowVisible()
      .then((visible) => {
        if (!cancelled) setFloatOn(visible)
      })
      .catch(() => {})
    const offShown = onFloatWindowShown(() => setFloatOn(true))
    const offHidden = onFloatWindowHidden(() => setFloatOn(false))
    return () => {
      cancelled = true
      offShown()
      offHidden()
    }
  }, [])

  async function handleFloatToggle(on: boolean) {
    if (!on) {
      await hideFloatWindow()
      return
    }
    // Nothing picked yet: open the picker instead of an empty window;
    // the switch flips on once a selection is saved and shown.
    if (!floatSelection || floatSelection.paths.length === 0) {
      setFloatPickerOpen(true)
      return
    }
    try {
      await showFloatWindow()
    } catch (e) {
      toast.error(t('devices.toastFloatShowFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  async function handleFloatSave(selection: FloatSelectionView) {
    await saveFloatSelection(selection.tabId, selection.paths)
    setFloatSelection(selection)
    try {
      await showFloatWindow()
    } catch (e) {
      toast.error(t('devices.toastFloatShowFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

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

      {snapshot && (
        <div className="m3-surface p-5">
          <VStack gap={4}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <IconTerminal2 size={16} stroke={1.75} className="text-[var(--color-text-secondary)]" />
              <Heading level={2} weight="semibold">{t('devices.customCommands')}</Heading>
              <HStack gap={2} className="ml-auto" wrap="wrap">
                {/* Floating window switch + re-pick gear. The switch only
                    opens the window once commands are picked; with no
                    saved selection it opens the picker instead. */}
                <HStack gap={2} vAlign="center">
                  <Text type="body" color="secondary">
                    {t('devices.floatWindow')}
                  </Text>
                  <Switch
                    label={t('devices.floatWindow')}
                    isLabelHidden
                    value={floatOn}
                    onChange={(value) => void handleFloatToggle(value)}
                    isDisabled={batTabs.length === 0}
                  />
                </HStack>
                <GlassButton
                  tint={GLASS_REGULAR_TINT}
                  size="md"
                  icon={<IconSettings size={16} stroke={1.75} />}
                  iconPosition="start"
                  disabled={batTabs.length === 0}
                  onClick={() => setFloatPickerOpen(true)}
                >
                  {t('float.pickerPickCommands')}
                </GlassButton>
                <GlassButton
                  tint={GLASS_REGULAR_TINT}
                  size="md"
                  icon={<IconFolderOpen size={16} stroke={1.75} />}
                  iconPosition="start"
                  disabled={batImporting}
                  aria-busy={batImporting}
                  onClick={handleImportBatFiles}
                >
                  {t('devices.importBatFiles')}
                </GlassButton>
                {activeBatTab && !renamingTab && (
                  <>
                    <GlassButton
                      tint={GLASS_REGULAR_TINT}
                      size="md"
                      icon={<IconPencil size={16} stroke={1.75} />}
                      iconPosition="start"
                      onClick={() => {
                        setTabNameDraft(activeBatTab.name)
                        setRenamingTab(true)
                      }}
                    >
                      {t('devices.renameTab')}
                    </GlassButton>
                    <GlassButton
                      tint={GLASS_REGULAR_TINT}
                      size="md"
                      icon={<IconTrash size={16} stroke={1.75} />}
                      iconPosition="start"
                      onClick={handleDeleteBatTab}
                    >
                      {t('devices.deleteTab')}
                    </GlassButton>
                  </>
                )}
              </HStack>
            </HStack>

            {renamingTab && activeBatTab && (
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
                  <label className="text-[14px] font-medium text-[var(--color-text-secondary)]">
                    {t('devices.tabName')}
                  </label>
                  <GlassInput
                    material="tinted"
                    size="lg"
                    value={tabNameDraft}
                    onValueChange={setTabNameDraft}
                    className="w-full border border-[var(--color-border)] bg-[var(--color-surface-inset)]"
                  />
                </div>
                <HStack gap={2} className="shrink-0">
                  <GlassButton
                    tint={GLASS_REGULAR_TINT}
                    size="md"
                    icon={<IconCheck size={16} stroke={1.75} />}
                    iconPosition="start"
                    disabled={!tabNameDraft.trim()}
                    onClick={handleRenameBatTab}
                  >
                    {t('common.save')}
                  </GlassButton>
                  <GlassButton
                    tint={GLASS_REGULAR_TINT}
                    size="md"
                    icon={<IconX size={16} stroke={1.75} />}
                    iconPosition="start"
                    onClick={() => setRenamingTab(false)}
                  >
                    {t('common.cancel')}
                  </GlassButton>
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
                      {/* Plain buttons, not glass (2026-12-12, audit
                          #6): .bat entries are unbounded in count and
                          diluted the screen's glass hierarchy. */}
                      {group.entries.map((entry) => (
                        <button
                          key={entry.path}
                          type="button"
                          disabled={runningBat !== null || !activeSerial || entry.commandCount === 0}
                          aria-busy={runningBat === entry.name}
                          onClick={() => handleRunBat(entry)}
                          className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-background-card)] px-5 text-[14px] font-semibold whitespace-nowrap text-[var(--color-text-primary)] outline-none transition-colors duration-150 hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <IconPlayerPlay size={16} stroke={1.75} />
                          {entry.name}
                        </button>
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
                        <pre className="whitespace-pre-wrap break-all text-[var(--color-text-error)]">{result.stderr}</pre>
                      )}
                      <p className={result.exitCode === 0 ? 'text-[var(--color-text-secondary)]' : 'text-[var(--color-text-error)]'}>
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

      <FloatWindowPicker
        open={floatPickerOpen}
        onClose={() => setFloatPickerOpen(false)}
        tabs={batTabs}
        initial={floatSelection}
        onSave={handleFloatSave}
      />
    </VStack>
  )
}
