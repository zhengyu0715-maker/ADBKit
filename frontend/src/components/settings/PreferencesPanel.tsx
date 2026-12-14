import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Switch } from '@astryxdesign/core/Switch'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { IconSettings as Settings } from "@tabler/icons-react"
import type { PreferencesPayload } from '@/lib/types'
import { useT, type Language } from '@/lib/i18n'
import { useSettings } from '@/hooks/useSettings'
import { normalizeThemePreference, useUIStore } from '@/stores/useUIStore'
import { SettingsSection } from './SettingsSection'

interface PreferencesPanelProps {
  preferences: PreferencesPayload
  errorMessage: string | null
  onApply: (partial: Partial<PreferencesPayload>) => void
  language?: Language
  onLanguageChange?: (language: Language) => void
}

const TERMINAL_MODES = [
  { value: 'adb-shell', label: 'ADB Shell' },
  { value: 'adb-host', label: 'ADB Host' },
  { value: 'fastboot-host', label: 'Fastboot Host' },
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

// Theme preference (2026-12-12, audit #19): System / Light / Dark. The
// local store resolves and renders immediately (System tracks the OS
// live); persistence follows through useSettings. No draft + Save.
function ThemeSwitcher() {
  const t = useT()
  const themePreference = useUIStore((s) => s.themePreference)
  const setThemePreference = useUIStore((s) => s.setThemePreference)
  const { appConfig, setTheme: persistTheme } = useSettings()

  // Sync the persisted preference in when config arrives/changes. The
  // local preference is deliberately NOT a dependency: a click sets it
  // first and persists second, and while the save is in flight the
  // persisted value is still the old one.
  useEffect(() => {
    if (!appConfig) return
    const persisted = normalizeThemePreference(appConfig.theme)
    if (persisted !== useUIStore.getState().themePreference) {
      setThemePreference(persisted)
    }
  }, [appConfig, setThemePreference])

  function handleChange(value: string) {
    const next = normalizeThemePreference(value)
    setThemePreference(next)
    void persistTheme(next)
  }

  return (
    <SegmentedControl
      value={themePreference}
      onChange={handleChange}
      label={t('settings.theme')}
    >
      <SegmentedControlItem value="system" label={t('settings.system')} />
      <SegmentedControlItem value="light" label={t('settings.light')} />
      <SegmentedControlItem value="dark" label={t('settings.dark')} />
    </SegmentedControl>
  )
}

// Every preference applies and persists immediately (2026-12-12, audit
// #17); there is no Save/Reset footer and leaving the page cannot drop
// an edit. The refresh-interval number commits on blur/Enter so typing
// "20" does not save "2" first.
export function PreferencesPanel({
  preferences,
  errorMessage,
  onApply,
  language,
  onLanguageChange,
}: PreferencesPanelProps) {
  const t = useT()
  const savedInterval = preferences.device_refresh_seconds ?? 8
  const [intervalDraft, setIntervalDraft] = useState(String(savedInterval))

  useEffect(() => {
    setIntervalDraft(String(savedInterval))
  }, [savedInterval])

  function commitInterval() {
    const v = Number.parseInt(intervalDraft, 10)
    if (Number.isNaN(v)) {
      setIntervalDraft(String(savedInterval))
      return
    }
    const clamped = Math.min(60, Math.max(2, v))
    setIntervalDraft(String(clamped))
    if (clamped !== savedInterval) onApply({ device_refresh_seconds: clamped })
  }

  return (
    <SettingsSection icon={<Settings size={20} stroke={1.75} />} title={t('settings.preferences')}>
      <div className="divide-y divide-border/40">
        <PrefRow label={t('settings.theme')} description={t('settings.themeDesc')}>
          <ThemeSwitcher />
        </PrefRow>

        {onLanguageChange && (
          <PrefRow label={t('settings.language')} description={t('settings.languageDesc')}>
            <SegmentedControl
              value={language ?? 'en'}
              onChange={(v) => onLanguageChange(v as Language)}
              label={t('settings.language')}
            >
              <SegmentedControlItem value="en" label="English" />
              {/* Honest label (audit #21): Chinese covers part of the UI. */}
              <SegmentedControlItem value="zh" label="中文（部分）" />
            </SegmentedControl>
          </PrefRow>
        )}

        <PrefRow label={t('settings.defaultTerminalMode')} description={t('settings.defaultTerminalModeDesc')}>
          <GlassSelect
            label={t('settings.defaultTerminalMode')}
            className="[&>label]:sr-only"
            value={preferences.default_terminal_mode || 'adb-shell'}
            onValueChange={(v) => onApply({ default_terminal_mode: v ?? 'adb-shell' })}
            options={TERMINAL_MODES}
          />
        </PrefRow>

        <PrefRow label={t('settings.autoRefreshDevices')} description={t('settings.autoRefreshDevicesDesc')}>
          <Switch
            label={t('settings.autoRefreshDevices')}
            isLabelHidden
            value={preferences.auto_refresh_devices ?? true}
            onChange={(v) => onApply({ auto_refresh_devices: v })}
          />
        </PrefRow>

        {(preferences.auto_refresh_devices ?? true) && (
          <PrefRow label={t('settings.refreshInterval')} description={t('settings.refreshIntervalDesc')}>
            <div className="relative flex items-center">
              <input
                type="number"
                min={2}
                max={60}
                aria-label={t('settings.refreshIntervalAria')}
                value={intervalDraft}
                onChange={(e) => setIntervalDraft(e.target.value)}
                onBlur={commitInterval}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur()
                }}
                className="h-11 w-24 rounded-full border border-[var(--color-border)] bg-[var(--color-background-card)] px-4 pr-8 text-center font-mono text-[14px] text-[var(--color-text-primary)] outline-none transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
              />
              <span className="pointer-events-none absolute right-4 font-mono text-[13px] text-[var(--color-text-secondary)]">s</span>
            </div>
          </PrefRow>
        )}

        <PrefRow label={t('settings.auditLogs')} description={t('settings.auditLogsDesc')}>
          <Switch
            label={t('settings.auditLogs')}
            isLabelHidden
            value={preferences.audit_enabled ?? false}
            onChange={(v) => onApply({ audit_enabled: v })}
          />
        </PrefRow>
      </div>

      {errorMessage && (
        <p className="mt-3 text-[14px] font-semibold text-[var(--color-text-error)]">{errorMessage}</p>
      )}
    </SettingsSection>
  )
}
