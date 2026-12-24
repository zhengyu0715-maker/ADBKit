import { useState } from 'react'
import { IconArrowLeft, IconCheck } from '@tabler/icons-react'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { useT } from '@/lib/i18n'
import { DIALOG_WIDE_CLASS } from '@/lib/glass'
import type { FloatSelectionView } from '@/services/floatWindowService'
import type { BatTabView } from '@/lib/types'

interface FloatWindowPickerProps {
  open: boolean
  onClose: () => void
  tabs: BatTabView[]
  initial: FloatSelectionView | null
  onSave: (selection: FloatSelectionView) => Promise<void>
}

// Two-step picker for the floating window. Step 1: pick a tab.
// Step 2: tick the commands inside that tab. Nothing ticked means the
// window must not open, so Save stays disabled until at least one
// command is ticked. Reopening with a saved selection shows that tab
// and its ticked commands, ready to amend.
export function FloatWindowPicker({
  open,
  onClose,
  tabs,
  initial,
  onSave,
}: FloatWindowPickerProps) {
  return (
    <GlassDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      {/* Mounted fresh on every open, so the step state starts from the
          saved selection (or the tab list when there is none) without an
          effect syncing state from props. */}
      {open && (
        <GlassDialogContent className={DIALOG_WIDE_CLASS}>
          <PickerBody tabs={tabs} initial={initial} onClose={onClose} onSave={onSave} />
        </GlassDialogContent>
      )}
    </GlassDialog>
  )
}

function PickerBody({
  tabs,
  initial,
  onClose,
  onSave,
}: {
  tabs: BatTabView[]
  initial: FloatSelectionView | null
  onClose: () => void
  onSave: (selection: FloatSelectionView) => Promise<void>
}) {
  const t = useT()
  const saved =
    initial && initial.tabId !== '' && initial.paths.length > 0 ? initial : null
  const [step, setStep] = useState<'tabs' | 'entries'>(saved ? 'entries' : 'tabs')
  const [selectedTabId, setSelectedTabId] = useState(saved?.tabId ?? '')
  const [ticked, setTicked] = useState<string[]>(saved?.paths ?? [])
  const [saving, setSaving] = useState(false)

  const selectedTab = tabs.find((tab) => tab.id === selectedTabId)
  const entryCount = (tab: BatTabView) =>
    tab.groups.reduce((sum, group) => sum + group.entries.length, 0)

  function pickTab(tabId: string) {
    setSelectedTabId(tabId)
    setTicked([])
    setStep('entries')
  }

  function toggleTick(path: string, checked: boolean) {
    setTicked((prev) =>
      checked ? [...prev, path] : prev.filter((p) => p !== path),
    )
  }

  async function handleSave() {
    if (!selectedTabId || ticked.length === 0) return
    setSaving(true)
    try {
      await onSave({ tabId: selectedTabId, paths: ticked })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <GlassDialogTitle>
        {step === 'tabs' ? t('float.pickerPickTab') : t('float.pickerPickCommands')}
      </GlassDialogTitle>
      <GlassDialogDescription>
        {step === 'tabs' ? t('float.pickerPickTabHint') : selectedTab?.name}
      </GlassDialogDescription>

      {/* px-3/-mx-3: the glass checkbox canvas overhangs its box by
          ~9px; without horizontal room the scroll container clips its
          left edge (2026-12-14). Negative margin keeps alignment. */}
      <div className="-mx-3 max-h-[50vh] min-h-0 space-y-4 overflow-y-auto px-3">
        {step === 'tabs' ? (
          tabs.length === 0 ? (
            <Text type="body" color="secondary">
              {t('float.pickerNoTabs')}
            </Text>
          ) : (
            <VStack gap={2}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => pickTab(tab.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-[var(--color-surface-inset)] px-4 py-3 text-left outline-none hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
                >
                  <span className="truncate text-[14px] font-semibold text-[var(--color-text-primary)]">
                    {tab.name}
                  </span>
                  <span className="shrink-0 text-[14px] text-[var(--color-text-secondary)]">
                    {t('float.pickerEntryCount', { count: entryCount(tab) })}
                  </span>
                </button>
              ))}
            </VStack>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={() => setStep('tabs')}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg px-1 py-1 text-[14px] font-medium text-[var(--color-text-secondary)] outline-none hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
            >
              <IconArrowLeft size={15} stroke={1.75} />
              {t('float.pickerBackToTabs')}
            </button>
            {selectedTab && entryCount(selectedTab) === 0 && (
              <Text type="body" color="secondary">
                {t('float.pickerNoCommands')}
              </Text>
            )}
            {selectedTab?.groups.map((group) => (
              <VStack key={group.name} gap={2}>
                <Text type="body" color="secondary">
                  {group.name}
                </Text>
                {group.entries.map((entry) => {
                  const checked = ticked.includes(entry.path)
                  const disabled = entry.commandCount === 0
                  return (
                    // Plain flat checkbox row (2026-12-14): the glass
                    // cap checkbox looked bad here; this matches the
                    // app's plain controls. Whole row toggles.
                    <button
                      key={entry.path}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={entry.displayName || entry.name}
                      title={entry.name}
                      disabled={disabled}
                      onClick={() => toggleTick(entry.path, !checked)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-left outline-none transition-colors hover:bg-[var(--color-surface-inset)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span
                        aria-hidden
                        className={
                          checked
                            ? 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                            : 'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[var(--color-border)] bg-[var(--color-background-card)]'
                        }
                      >
                        {checked && <IconCheck size={14} stroke={3} />}
                      </span>
                      <span className="min-w-0 truncate text-[14px] font-medium text-[var(--color-text-primary)]">
                        {entry.displayName || entry.name}
                      </span>
                    </button>
                  )
                })}
              </VStack>
            ))}
          </>
        )}
      </div>

      <div className="flex justify-end gap-2.5">
        <GlassDialogClose disabled={saving}>
          {t('common.cancel')}
        </GlassDialogClose>
        {step === 'entries' && (
          // Plain solid pill, not a glass button: the tinted glass
          // canvas rendered statically irregular in this dialog
          // (2026-12-14, user photo), while the plain Cancel beside
          // it was clean. Same height and accent colour.
          <button
            type="button"
            disabled={ticked.length === 0}
            aria-busy={saving}
            onClick={handleSave}
            className="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--color-accent)] px-6 text-[15px] font-semibold whitespace-nowrap text-[var(--color-on-accent)] outline-none transition-opacity select-none hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconCheck size={16} stroke={1.75} />
            {t('common.save')}
          </button>
        )}
      </div>
    </>
  )
}
