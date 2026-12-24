import { useState, useEffect } from 'react'
import {
  IconTerminal2,
  IconFolderOpen,
  IconPlayerPlay,
  IconPencil,
  IconTrash,
  IconCheck,
  IconX,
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
import { selectBatFiles } from '@/services/fileService'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import { layoutCommandGroups } from '@/lib/customCommandLayout'
import type { BatEntry, BatRunResult, BatTabView } from '@/lib/types'

// Custom commands live in config.json (bat_tabs), not on a device, so
// this card renders with or without a connected device: importing,
// renaming/deleting tabs and picking floating-window commands all
// work offline; only running a command needs a device, and it targets
// whichever device is active when clicked. Split out of
// DeviceInspector (which only renders for a connected device) so the
// Devices page can always show it.
export function CustomCommandsCard() {
  const t = useT()
  const { activeSerial } = useDevices()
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

  // One column per category (a dominant category splits into two or
  // three; the serial zone chunks at 8 per column, see
  // customCommandLayout); the columns share the card width equally
  // and only scroll sideways when even 110px columns no longer fit.
  const columnGroups = activeBatTab ? layoutCommandGroups(activeBatTab.groups) : []
  const totalColumns = columnGroups.reduce((sum, group) => sum + group.columns.length, 0)

  return (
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

        {!activeSerial && batTabs.length > 0 && (
          <Text type="body" color="secondary">
            {t('devices.customCommandsNoDevice')}
          </Text>
        )}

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

            {activeBatTab && columnGroups.length === 0 && (
              <Text type="body" color="secondary">{t('devices.noBatFiles')}</Text>
            )}
            {columnGroups.length > 0 && (
              <div className="overflow-x-auto">
                <div
                  className="grid w-full items-start gap-2"
                  style={{
                    gridTemplateColumns: `repeat(${totalColumns}, minmax(110px, 1fr))`,
                    minWidth: `calc(${totalColumns} * 110px + ${Math.max(totalColumns - 1, 0)} * 8px)`,
                  }}
                >
                  {columnGroups.map((group) => (
                    <div
                      key={group.name}
                      className="flex min-w-0 flex-col gap-2"
                      style={{ gridColumn: `span ${group.columns.length}` }}
                    >
                      <Text type="body" color="secondary" maxLines={1}>{group.name}</Text>
                      <div
                        className="grid items-start gap-2"
                        style={{ gridTemplateColumns: `repeat(${group.columns.length}, minmax(0, 1fr))` }}
                      >
                        {group.columns.map((column, columnIndex) => (
                          <div key={columnIndex} className="flex min-w-0 flex-col gap-2">
                            {/* Plain buttons, not glass (2026-12-12, audit
                                #6): .bat entries are unbounded in count and
                                diluted the screen's glass hierarchy. Equal
                                width per column, left-aligned, long names
                                truncate with the full name in the title. */}
                            {column.map((entry) => (
                              <button
                                key={entry.path}
                                type="button"
                                title={entry.name}
                                disabled={runningBat !== null || !activeSerial || entry.commandCount === 0}
                                aria-busy={runningBat === entry.name}
                                onClick={() => handleRunBat(entry)}
                                className="inline-flex h-10 w-full cursor-pointer items-center justify-start gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-background-card)] px-4 text-left text-[14px] font-semibold whitespace-nowrap text-[var(--color-text-primary)] outline-none transition-colors duration-150 hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <IconPlayerPlay size={16} stroke={1.75} className="shrink-0" />
                                {/* Shortened label (shared segments
                                    stripped by the backend); the full
                                    file name stays in the title. */}
                                <span className="min-w-0 truncate">{entry.displayName || entry.name}</span>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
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

      <FloatWindowPicker
        open={floatPickerOpen}
        onClose={() => setFloatPickerOpen(false)}
        tabs={batTabs}
        initial={floatSelection}
        onSave={handleFloatSave}
      />
    </div>
  )
}
