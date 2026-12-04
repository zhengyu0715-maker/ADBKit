import type { ReactNode } from 'react'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { Switch } from '@astryxdesign/core/Switch'
import {
  IconSun as Sun,
  IconMoon as Moon,
  IconRotate2 as RotateCcw,
  IconDeviceFloppy as Save,
  IconSettings as Settings,
  IconArrowsMaximize as Maximize,
  IconArrowsMinimize as Windowed,
  IconRectangle as Rectangle,
  IconLoader2 as Loader2,
} from "@tabler/icons-react"
import type { PreferencesPayload } from '@/lib/types'
import type { WindowStateOption } from '@/services/settingsService'
import { useT, type Language } from '@/lib/i18n'
import { SettingsSection } from './SettingsSection'

interface PreferencesPanelProps {
  preferencesDraft: PreferencesPayload
  saving: boolean
  hasChanges: boolean
  errorMessage: string | null
  onDraftChange: (draft: Partial<PreferencesPayload>) => void
  onSave: () => void
  onReset: () => void
  language?: Language
  onLanguageChange?: (language: Language) => void
  windowState?: WindowStateOption
  savingWindowState?: boolean
  onWindowStateChange?: (state: WindowStateOption) => void
}

const TERMINAL_MODES = [
  { value: 'adb-shell', label: 'ADB Shell' },
  { value: 'adb-host', label: 'ADB Host' },
  { value: 'fastboot-host', label: 'Fastboot Host' },
]

const WINDOW_STATE_OPTIONS: {
  value: WindowStateOption
  labelKey: 'settings.maximized' | 'settings.windowed' | 'settings.fullscreen'
  descriptionKey: 'settings.maximizedDesc' | 'settings.windowedDesc' | 'settings.fullscreenDesc'
}[] = [
  { value: 'maximised', labelKey: 'settings.maximized', descriptionKey: 'settings.maximizedDesc' },
  { value: 'normal', labelKey: 'settings.windowed', descriptionKey: 'settings.windowedDesc' },
  { value: 'fullscreen', labelKey: 'settings.fullscreen', descriptionKey: 'settings.fullscreenDesc' },
]

function PrefRow({ label, description, children }: { label: string; description: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div className="min-w-0 space-y-0.5">
        <p className="text-[16px] font-semibold text-[var(--color-text-primary)]">{label}</p>
        <p className="text-[14px] leading-relaxed text-[var(--color-text-secondary)]">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

const outlineButton =
  'flex h-11 items-center gap-2 rounded-full border border-border/50 px-5 text-[15px] font-semibold text-[var(--color-text-primary)] transition-[background-color,opacity] duration-150 hover:bg-[var(--color-background-card)]/60 focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-40 motion-reduce:transition-none'

export function PreferencesPanel({
  preferencesDraft,
  saving,
  hasChanges,
  errorMessage,
  onDraftChange,
  onSave,
  onReset,
  language,
  onLanguageChange,
  windowState,
  savingWindowState,
  onWindowStateChange,
}: PreferencesPanelProps) {
  const t = useT()
  const windowOption = WINDOW_STATE_OPTIONS.find((o) => o.value === windowState)
  const windowDescription = windowOption ? t(windowOption.descriptionKey) : t('settings.maximizedDesc')

  return (
    <SettingsSection icon={<Settings size={20} stroke={1.75} />} title={t('settings.preferences')}>
      <div className="divide-y divide-border/40">
        <PrefRow label={t('settings.theme')} description={t('settings.themeDesc')}>
          <SegmentedControl
            value={preferencesDraft.theme}
            onChange={(v) => onDraftChange({ theme: v as 'dark' | 'light' })}
            label={t('settings.theme')}
          >
            <SegmentedControlItem value="dark" label={t('settings.dark')} icon={<Moon size={18} stroke={1.75} />} />
            <SegmentedControlItem value="light" label={t('settings.light')} icon={<Sun size={18} stroke={1.75} />} />
          </SegmentedControl>
        </PrefRow>

        {onLanguageChange && (
          <PrefRow label={t('settings.language')} description={t('settings.languageDesc')}>
            <SegmentedControl
              value={language ?? 'en'}
              onChange={(v) => onLanguageChange(v as Language)}
              label={t('settings.language')}
            >
              <SegmentedControlItem value="en" label="English" />
              <SegmentedControlItem value="zh" label="中文" />
            </SegmentedControl>
          </PrefRow>
        )}

        {onWindowStateChange && (
          <PrefRow
            label={t('settings.window')}
            description={`${windowDescription} · ${t('settings.takesEffectNextLaunch')}`}
          >
            <SegmentedControl
              value={windowState ?? 'maximised'}
              onChange={(v) => onWindowStateChange(v as WindowStateOption)}
              isDisabled={savingWindowState}
              label={t('settings.window')}
            >
              {WINDOW_STATE_OPTIONS.map(({ value, labelKey }) => (
                <SegmentedControlItem
                  key={value}
                  value={value}
                  label={t(labelKey)}
                  icon={
                    value === 'maximised' ? <Maximize size={18} stroke={1.75} />
                    : value === 'normal' ? <Windowed size={18} stroke={1.75} />
                    : <Rectangle size={18} stroke={1.75} />
                  }
                />
              ))}
            </SegmentedControl>
          </PrefRow>
        )}

        <PrefRow label={t('settings.defaultTerminalMode')} description={t('settings.defaultTerminalModeDesc')}>
          <div className="w-[180px]">
            <Selector
              label={t('settings.defaultTerminalMode')}
              isLabelHidden
              value={preferencesDraft.default_terminal_mode || 'adb-shell'}
              onChange={(v) => onDraftChange({ default_terminal_mode: String(v) })}
              options={TERMINAL_MODES}
            />
          </div>
        </PrefRow>

        <PrefRow label={t('settings.autoRefreshDevices')} description={t('settings.autoRefreshDevicesDesc')}>
          <Switch
            label={t('settings.autoRefreshDevices')}
            isLabelHidden
            value={preferencesDraft.auto_refresh_devices ?? true}
            onChange={(v) => onDraftChange({ auto_refresh_devices: v })}
          />
        </PrefRow>

        {(preferencesDraft.auto_refresh_devices ?? true) && (
          <PrefRow label={t('settings.refreshInterval')} description={t('settings.refreshIntervalDesc')}>
            <div className="relative flex items-center">
              <input
                type="number"
                min={2}
                max={60}
                aria-label={t('settings.refreshIntervalAria')}
                value={preferencesDraft.device_refresh_seconds ?? 8}
                onChange={(e) => {
                  const v = Number.parseInt(e.target.value, 10)
                  if (!Number.isNaN(v)) onDraftChange({ device_refresh_seconds: v })
                }}
                className="h-11 w-24 rounded-full bg-[var(--color-background-card)] px-4 pr-8 text-center font-mono text-[14px] text-[var(--color-text-primary)] outline-none transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
              />
              <span className="pointer-events-none absolute right-4 font-mono text-[13px] text-[var(--color-text-secondary)]">s</span>
            </div>
          </PrefRow>
        )}

        <PrefRow label={t('settings.auditLogs')} description={t('settings.auditLogsDesc')}>
          <Switch
            label={t('settings.auditLogs')}
            isLabelHidden
            value={preferencesDraft.audit_enabled ?? false}
            onChange={(v) => onDraftChange({ audit_enabled: v })}
          />
        </PrefRow>
      </div>

      {errorMessage && (
        <p className="mt-3 text-[14px] font-semibold text-[var(--color-error)]">{errorMessage}</p>
      )}

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-border/40 pt-4">
        <button type="button" onClick={onReset} disabled={!hasChanges || saving} className={outlineButton}>
          <RotateCcw size={18} stroke={1.75} />
          {t('common.reset')}
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!hasChanges || saving}
          className="flex h-11 items-center gap-2 rounded-full bg-[var(--color-accent)] px-6 text-[15px] font-bold text-white transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:opacity-40 motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          {saving ? (
            <Loader2 size={18} stroke={1.75} className="animate-spin motion-reduce:animate-none" />
          ) : (
            <Save size={18} stroke={1.75} />
          )}
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </SettingsSection>
  )
}