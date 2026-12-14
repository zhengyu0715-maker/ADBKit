import { create } from 'zustand'

export type ThemePreference = 'dark' | 'light' | 'system'
export type ResolvedTheme = 'dark' | 'light'

interface UIState {
  /** Resolved appearance actually rendered. */
  theme: ResolvedTheme
  /** Persisted preference; 'system' follows the OS. */
  themePreference: ThemePreference
  commandPaletteOpen: boolean
  startupLoading: boolean
  setTheme: (theme: ResolvedTheme) => void
  setThemePreference: (preference: ThemePreference) => void
  toggleCommandPalette: () => void
  setCommandPaletteOpen: (open: boolean) => void
  setStartupLoading: (loading: boolean) => void
}

export function normalizeThemePreference(value: string | undefined | null): ThemePreference {
  return value === 'light' || value === 'system' ? value : 'dark'
}

function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference === 'system' ? systemTheme() : preference
}

// Render-only theme state. The persisted preference lives in config.json
// and is synced in by AppShell once the config query resolves; 'system'
// resolves through matchMedia and tracks OS changes live (2026-12-12,
// audit #19). The resolved value feeds <Theme mode=...> at the app root;
// Astryx syncs data-theme on <html>.
let systemListener: ((e: MediaQueryListEvent) => void) | null = null

// Startup flash prevention (audit #19): the persisted preference is
// mirrored to localStorage so the first frame already uses it, instead
// of guessing from the OS and flipping when config.json arrives.
const THEME_MIRROR_KEY = 'adbkit-theme-preference'
function initialPreference(): ThemePreference {
  try {
    return normalizeThemePreference(localStorage.getItem(THEME_MIRROR_KEY))
  } catch {
    return 'dark'
  }
}

export const useUIStore = create<UIState>((set, get) => ({
  theme: resolveTheme(initialPreference()),
  themePreference: initialPreference(),
  commandPaletteOpen: false,
  startupLoading: true,

  setTheme: (theme) => set({ theme }),

  setThemePreference: (preference) => {
    try {
      localStorage.setItem(THEME_MIRROR_KEY, preference)
    } catch {
      // Mirror is best-effort; config.json remains the source of truth.
    }
    set({ themePreference: preference, theme: resolveTheme(preference) })
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    if (systemListener) {
      query.removeEventListener('change', systemListener)
      systemListener = null
    }
    if (preference === 'system') {
      systemListener = () => {
        if (get().themePreference === 'system') set({ theme: systemTheme() })
      }
      query.addEventListener('change', systemListener)
    }
  },

  toggleCommandPalette: () =>
    set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen })),

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  setStartupLoading: (loading) => set({ startupLoading: loading }),
}))
