import { describe, it, expect, beforeEach, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { Theme } from '@astryxdesign/core/theme'
import { themes, defaultThemeSlug } from '@/astryx-themes'
import { PreferencesPanel } from '../PreferencesPanel'
import { renderRoute } from '@/test-utils'
import { useUIStore } from '@/stores/useUIStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import type { PreferencesPayload } from '@/lib/types'

// Mock in-file (hoisted above imports): the shared mock in test-utils.tsx
// does not reliably win over the real module for this file's import order,
// so the config query would hit the real Wails binding and fail.
// Implementations live in the factory: ones set in beforeEach do not reach
// the mock instance the hook calls.
const mockConfig = vi.hoisted(() => ({
  adb_path: '',
  fastboot_path: '',
  scrcpy_path: '',
  setup_completed: true,
  theme: 'dark',
  language: 'en',
  binary_versions: {},
  device_nicknames: {},
  logcat_buffer_limit: 5000,
  scrcpy_options: {},
  scrcpy_presets: [],
  default_terminal_mode: 'adb-shell',
  auto_refresh_devices: true,
  device_refresh_seconds: 8,
  audit_enabled: true,
}))

vi.mock('@/services/settingsService', () => ({
  getAppConfig: vi.fn().mockResolvedValue(mockConfig),
  // Echo the requested theme back, like the real backend does, so the
  // persisted config matches what the switcher asked for.
  updatePreferences: vi.fn(async (payload: Record<string, unknown>) => ({
    ...mockConfig,
    ...payload,
  })),
}))

// NOTE: assertions below read the stores, not the mocked functions: this
// file's in-file mock and the shared test-utils mock register two
// instances of the settings service, and the hook calls the in-file one
// while a test-file import would bind the other. The store is the single
// source of truth either way.

const DRAFT: PreferencesPayload = {
  theme: 'dark',
  language: 'en',
  default_terminal_mode: 'adb-shell',
  auto_refresh_devices: true,
  device_refresh_seconds: 8,
  audit_enabled: false,
}

function renderPanel(props: Partial<React.ComponentProps<typeof PreferencesPanel>> = {}) {
  return renderRoute(
    <Theme theme={themes[defaultThemeSlug]} mode="dark">
      <PreferencesPanel
        preferences={DRAFT}
        errorMessage={null}
        onApply={vi.fn()}
        language="en"
        onLanguageChange={vi.fn()}
        {...props}
      />
    </Theme>,
  )
}

describe('PreferencesPanel (v3.5.0: no window row, theme switcher moved in)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useUIStore.setState({ theme: 'dark', themePreference: 'dark' })
    useSettingsStore.setState({ appConfig: null })
  })

  it('does not render a window-mode row anymore', () => {
    renderPanel()
    expect(screen.queryByText('Window')).toBeNull()
    expect(screen.queryByText('Maximized')).toBeNull()
    expect(screen.queryByText('Fullscreen')).toBeNull()
  })

  it('keeps the language segmented control untouched', () => {
    renderPanel({ language: 'zh' })
    expect(screen.getByText('中文（部分）')).toBeInTheDocument()
    expect(screen.getByText('English')).toBeInTheDocument()
  })

  it('theme switch applies immediately on click and then persists', async () => {
    renderPanel()

    // Wait for the config query to resolve so persistTheme has an
    // appConfig to compare against.
    await waitFor(() => expect(useSettingsStore.getState().appConfig).not.toBeNull())

    // System / Light / Dark segmented control (2026-12-12, audit #19).
    expect(screen.getByText('System')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Light'))

    // Immediate: local preference + resolved theme flip on click,
    // before persistence resolves. No Save step exists anymore.
    expect(useUIStore.getState().themePreference).toBe('light')
    expect(useUIStore.getState().theme).toBe('light')
    expect(screen.queryByText('Save')).toBeNull()

    await waitFor(() =>
      expect(useSettingsStore.getState().appConfig?.theme).toBe('light'),
    )
    expect(useUIStore.getState().theme).toBe('light')
  })
})
