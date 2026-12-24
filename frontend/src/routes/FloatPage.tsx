import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { IconMinus, IconPlayerPlay, IconX } from '@tabler/icons-react'
import { Window } from '@wailsio/runtime'
import { GlassCard } from '@/components/liquid-glass/glass-card'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { getBatTabs, runBatFile } from '@/services/customCmdService'
import { getActiveSerial, getDevices } from '@/services/deviceService'
import { getAppConfig } from '@/services/settingsService'
import {
  getFloatSelection,
  hideFloatWindow,
  type FloatSelectionView,
} from '@/services/floatWindowService'
import { SystemTransparencyEnabled } from '../../bindings/ADBKit/internal/app/app'
import { normalizeThemePreference, useUIStore } from '@/stores/useUIStore'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import { useSuppressNativeContextMenu } from '@/lib/useSuppressNativeContextMenu'
import type { BatTabView } from '@/lib/types'

interface FloatEntry {
  name: string
  displayName: string
  serial: number
  path: string
}

// The floating command window (/#/float, outside AppShell): a small
// frameless glass panel with the saved commands in two columns. It runs
// in its own webview, so it reads its state from the Go side on a short
// poll instead of sharing the main window's stores. Buttons are greyed
// when no device is connected. Closing only hides the window; the
// program exit is what destroys it.
export function FloatPage() {
  const t = useT()
  useSuppressNativeContextMenu()
  const setThemePreference = useUIStore((s) => s.setThemePreference)
  const [tabName, setTabName] = useState('')
  const [entries, setEntries] = useState<FloatEntry[]>([])
  const [hasSelection, setHasSelection] = useState(false)
  const [hasDevice, setHasDevice] = useState(false)
  const [serial, setSerial] = useState('')
  const [runningPath, setRunningPath] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const mounted = useRef(true)

  // The float route sits outside AppShell, which is what normally syncs
  // the persisted theme from config.json — do it here, or the panel
  // would follow the OS theme instead of the app theme.
  useEffect(() => {
    mounted.current = true
    // Mark this document as the float window so the transparency-off
    // CSS can keep the body transparent (rounded corners) while only
    // the panel goes solid (v3.6.2).
    document.body.dataset.floatWindow = 'true'
    void getAppConfig()
      .then((cfg) => {
        if (mounted.current) {
          setThemePreference(normalizeThemePreference(cfg.theme))
        }
      })
      .catch(() => {})
    return () => {
      mounted.current = false
      delete document.body.dataset.floatWindow
      delete document.documentElement.dataset.transparency
    }
  }, [setThemePreference])

  const refresh = useCallback(async () => {
    try {
      const [selection, tabs, devices, active, cfg, transparency]: [
        FloatSelectionView,
        BatTabView[],
        Awaited<ReturnType<typeof getDevices>>,
        string,
        Awaited<ReturnType<typeof getAppConfig>>,
        boolean | null,
      ] = await Promise.all([
        getFloatSelection(),
        getBatTabs(),
        getDevices(),
        getActiveSerial(),
        getAppConfig(),
        // Own transparency sync (v3.6.2): TransparencyPrompt only runs
        // in the main window's document, so this separate webview never
        // got data-transparency="off" and the panel vanished into the
        // desktop when Windows transparency effects were off. Checked
        // on every poll so enabling it in the main window restores the
        // glass look here within ~2s. Null = check failed, keep state.
        SystemTransparencyEnabled().catch(() => null),
      ])
      if (!mounted.current) return
      if (transparency === false) {
        document.documentElement.dataset.transparency = 'off'
      } else if (transparency === true) {
        delete document.documentElement.dataset.transparency
      }
      // Theme follows the app live. A mount-only sync froze the panel on
      // the startup theme (dark by default), so a later toggle in the main
      // window never reached it and the panel stayed black in light mode.
      // Reading it on every poll keeps it in step within ~2s.
      const preference = normalizeThemePreference(cfg.theme)
      if (useUIStore.getState().themePreference !== preference) {
        setThemePreference(preference)
      }
      setSerial(active)
      setHasDevice(devices.some((d) => d.mode === 'adb' && d.state === 'device'))
      setHasSelection(selection.tabId !== '' && selection.paths.length > 0)
      const tab = tabs.find((candidate) => candidate.id === selection.tabId)
      setTabName(tab?.name ?? '')
      const byPath = new Map<string, FloatEntry>()
      for (const group of tab?.groups ?? []) {
        for (const entry of group.entries) {
          byPath.set(entry.path, {
            name: entry.name,
            displayName: entry.displayName || entry.name,
            serial: entry.serial ?? 0,
            path: entry.path,
          })
        }
      }
      // Drop entries that no longer exist. Serial-numbered commands
      // sort by serial ascending (same order as the main card's
      // serial zone); categorised commands keep the saved tick order
      // after them. The panel stays two columns either way.
      const picked = selection.paths
        .filter((p) => byPath.has(p))
        .map((p) => byPath.get(p) as FloatEntry)
      const serialPicked = picked
        .filter((entry) => entry.serial > 0)
        .sort(
          (a, b) =>
            a.serial - b.serial ||
            a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
        )
      const categoryPicked = picked.filter((entry) => entry.serial === 0)
      setEntries([...serialPicked, ...categoryPicked])
    } catch {
      // Poll failures (e.g. backend busy) leave the last good state.
    } finally {
      if (mounted.current) setLoading(false)
    }
  }, [setThemePreference])

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), 2000)
    const onFocus = () => void refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh])

  async function handleRun(entry: FloatEntry) {
    if (!serial || runningPath) return
    setRunningPath(entry.path)
    try {
      const result = await runBatFile(serial, entry.path)
      if (!result.success) {
        toast.error(t('float.toastRunFailed'), { description: entry.name })
      }
    } catch (e) {
      toast.error(t('float.toastRunFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      if (mounted.current) setRunningPath(null)
    }
  }

  return (
    <div
      // No inset: the panel fills the window, so no transparent ring
      // floats around it (2026-12-14). Only the panel's rounded
      // corners stay transparent.
      className="flex h-screen overflow-hidden bg-transparent text-[var(--color-text-primary)]"
      // The whole panel drags the frameless window: the drag region used
      // to be only the thin header strip, so grabbing the window body
      // (most of the surface) did nothing and it felt undraggable.
      // Interactive controls opt out with no-drag below.
      style={{ '--wails-draggable': 'drag' } as CSSProperties}
    >
      {/* Regular glass panel (2026-12-12 HIG): the float window is the
          functional layer floating over other apps, so whole-window
          glass is correct here; clear material at the card's default
          heavy tint keeps text legible over any desktop. Reduce
          Transparency / forced-colors fall back via index.css. */}
      {/* Heavier tint + rim line (2026-12-14): over a white page the
          panel must still read as a floating window, and the backdrop
          showing through was too strong. Internal scroll hides its
          scrollbar; the window itself never scrolls. */}
      <GlassCard
        data-float-panel=""
        tint={0.96}
        optics={{
          borderAlpha: 0.22,
          outlineAlpha: 0.3,
          dark: { borderAlpha: 0.45, outlineAlpha: 0.3 },
        }}
        className="flex h-full w-full flex-col gap-3 overflow-y-auto p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex items-center gap-2 px-1">
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
            {tabName || t('float.title')}
          </span>
          <button
            type="button"
            aria-label={t('float.minimise')}
            onClick={() => void Window.Minimise()}
            style={{ '--wails-draggable': 'no-drag' } as CSSProperties}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] outline-none hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
          >
            <IconMinus size={15} stroke={1.75} />
          </button>
          <button
            type="button"
            aria-label={t('float.close')}
            onClick={() => void hideFloatWindow()}
            style={{ '--wails-draggable': 'no-drag' } as CSSProperties}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] outline-none hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
          >
            <IconX size={15} stroke={1.75} />
          </button>
        </div>

        {loading ? (
          <p className="px-1 text-[14px] text-[var(--color-text-secondary)]">
            {t('float.loading')}
          </p>
        ) : !hasSelection ? (
          <p className="px-1 text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
            {t('float.noSelection')}
          </p>
        ) : entries.length === 0 ? (
          <p className="px-1 text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
            {t('float.noEntries')}
          </p>
        ) : (
          <div
            className="grid grid-cols-2 gap-2"
            style={{ '--wails-draggable': 'no-drag' } as CSSProperties}
          >
            {entries.map((entry) => (
              <GlassButton
                key={entry.path}
                tint={GLASS_REGULAR_TINT}
                size="md"
                icon={<IconPlayerPlay size={15} stroke={1.75} />}
                iconPosition="start"
                title={entry.name}
                disabled={!hasDevice || runningPath !== null}
                aria-busy={runningPath === entry.path}
                onClick={() => void handleRun(entry)}
                className="w-full justify-start"
              >
                <span className="truncate">
                  {runningPath === entry.path ? t('float.running') : entry.displayName}
                </span>
              </GlassButton>
            ))}
          </div>
        )}

        {!loading && hasSelection && !hasDevice && (
          <p className="px-1 text-[14px] text-[var(--color-text-secondary)]">
            {t('float.noDevice')}
          </p>
        )}
      </GlassCard>
    </div>
  )
}

export default FloatPage
