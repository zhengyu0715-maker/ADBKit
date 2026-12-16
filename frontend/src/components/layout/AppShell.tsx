import { lazy, Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Window } from '@wailsio/runtime'
import { AppSideNav } from './AppSideNav'
import { AmbientBackground } from './AmbientBackground'
import { SetupWizard } from '@/components/setup/SetupWizard'
import { getSetupState } from '@/services/binaryService'
import { getAppConfig } from '@/services/settingsService'
import { normalizeThemePreference, useUIStore } from '@/stores/useUIStore'
import { useDeviceSync } from '@/hooks/useDeviceSync'
import { normalizeLanguage, useI18nStore, useT, type TranslationKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useSuppressNativeContextMenu } from '@/lib/useSuppressNativeContextMenu'
import { TransparencyPrompt } from './TransparencyPrompt'

const CommandPalette = lazy(() =>
  import('@/components/common/CommandPalette').then(({ CommandPalette: Component }) => ({ default: Component })),
)

function StartupLoader() {
  const t = useT()
  return (
    <div className="flex h-screen items-center justify-center bg-background text-foreground">
      <div className="flex flex-col items-center gap-3">
        <img src="/logo.webp" alt="ADBKit" className="h-12 w-12 object-contain opacity-80" />
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none" />
        <span className="text-[14px] text-muted-foreground">{t('common.loading')}</span>
      </div>
    </div>
  )
}

function DeviceSync() {
  useDeviceSync()
  return null
}

const ROUTE_TITLE_KEYS: Partial<Record<string, TranslationKey>> = {
  '/': 'nav.dashboard',
  '/devices': 'nav.devices',
  '/files': 'nav.files',
  '/terminal': 'nav.terminal',
  '/scrcpy': 'nav.scrcpy',
  '/settings': 'nav.settings',
}

// Hidden pages keep their English window titles.
const ROUTE_TITLES: Record<string, string> = {
  '/apps': 'Apps',
  '/flasher': 'Flasher',
}

// Mirror the OS window title onto the current menu position, e.g.
// "Devices". document.title alone does not reach the native window in
// WebKitGTK, so drive Window.SetTitle directly.
function useRouteTitle(pathname: string) {
  const t = useT()
  useEffect(() => {
    const key = ROUTE_TITLE_KEYS[pathname]
    const title = key ? t(key) : (ROUTE_TITLES[pathname] ?? t('nav.dashboard'))
    document.title = title
    Window.SetTitle(title)
  }, [pathname, t])
}

// Press-light aim fix (2026-12-11, user-approved): the press light (LIGHT)
// is aimed from the glass's cached screen centre, which is only re-measured
// when the view is dirtied — scroll alone does not dirty it. Scrolling with
// the pointer parked over a glass row left the aim stale, so the light
// started from where the row was before the scroll. Re-measure on scroll via
// the `glass-measure` event GlassLayer already listens for; rAF-throttled to
// one pass per frame, only hosts inside the scrolled element. App-level
// only — the vendored liquid-glass files stay verbatim.
function useGlassMeasureOnScroll() {
  useEffect(() => {
    let raf = 0
    let pending: EventTarget | null = null
    const onScroll = (e: Event) => {
      pending = e.target
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const target = pending
        pending = null
        const box = target instanceof Element ? target : document.documentElement
        if (box.matches('[data-glass-host]')) box.dispatchEvent(new Event('glass-measure'))
        for (const host of box.querySelectorAll('[data-glass-host]')) {
          host.dispatchEvent(new Event('glass-measure'))
        }
      })
    }
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true })
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])
}

export function AppShell() {
  const location = useLocation()
  useRouteTitle(location.pathname)
  useGlassMeasureOnScroll()
  useSuppressNativeContextMenu()
  const isNoGlobalScroll = ['/apps', '/files', '/devices', '/terminal', '/scrcpy', '/settings'].includes(location.pathname)

  const [setupChecked, setSetupChecked] = useState(false)
  const [setupComplete, setSetupComplete] = useState(false)
  const setStartupLoading = useUIStore((s) => s.setStartupLoading)
  const setThemePreference = useUIStore((s) => s.setThemePreference)

  useEffect(() => {
    let cancelled = false
    Promise.all([getSetupState(), getAppConfig()])
      .then(([state, config]) => {
        if (cancelled) return
        setThemePreference(normalizeThemePreference(config.theme))
        useI18nStore.getState().setLanguage(normalizeLanguage(config.language))
        setSetupComplete(state.setupCompleted)
        setSetupChecked(true)
        setStartupLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setSetupComplete(false)
        setSetupChecked(true)
        setStartupLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [setStartupLoading, setThemePreference])

  if (!setupChecked) return <StartupLoader />

  if (!setupComplete) {
    return (
      <div data-file-drop-target="app" className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-transparent text-foreground">
        <AmbientBackground />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <SetupWizard onComplete={() => setSetupComplete(true)} />
        </main>
      </div>
    )
  }

  return (
    <>
      <DeviceSync />
      <div data-file-drop-target="app" className="relative flex h-screen overflow-hidden bg-transparent text-foreground">
        <AmbientBackground />
        <AppSideNav />
        <main className="flex min-w-0 flex-1 flex-col p-4">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background">
            <div
              className={cn(
                'flex min-h-0 flex-1 flex-col',
                isNoGlobalScroll ? 'overflow-hidden' : 'overflow-y-auto',
              )}
            >
              <Outlet />
            </div>
          </div>
        </main>
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
        <TransparencyPrompt />
      </div>
    </>
  )
}
