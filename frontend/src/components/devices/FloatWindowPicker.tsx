import { useState } from 'react'
import { IconArrowLeft, IconCheck } from '@tabler/icons-react'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { useT } from '@/lib/i18n'
import { GLASS_ACCENT, DIALOG_WIDE_CLASS } from '@/lib/glass'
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

      <div className="max-h-[50vh] min-h-0 space-y-4 overflow-y-auto">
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
                {group.entries.map((entry) => (
                  <Checkbox
                    key={entry.path}
                    checked={ticked.includes(entry.path)}
                    onChange={(checked) => toggleTick(entry.path, checked)}
                    label={entry.name}
                    color={GLASS_ACCENT}
                    disabled={entry.commandCount === 0}
                  />
                ))}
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
          <GlassButton
            material="tinted"
            size="lg"
            icon={<IconCheck size={16} stroke={1.75} />}
            iconPosition="start"
            disabled={ticked.length === 0}
            aria-disabled={ticked.length === 0 || undefined}
            aria-busy={saving}
            onClick={handleSave}
            className="bg-[var(--color-accent)] text-[var(--color-on-accent)]"
          >
            {t('common.save')}
          </GlassButton>
        )}
      </div>
    </>
  )
}
