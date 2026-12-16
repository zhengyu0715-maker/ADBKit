import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IconLayoutDashboard as LayoutDashboard,
  IconDeviceMobile as Smartphone,
  IconFolderOpen as FolderOpen,
  IconTerminal as Terminal,
  IconCast as MonitorPlay,
  IconSettings as Settings,
  IconSun as Sun,
  IconMoon as Moon,
  IconRefresh as RefreshCw,
  IconCamera as Camera,
  IconBolt as Bolt,
} from "@tabler/icons-react"
import {
  GlassSearch,
  type GlassSearchItem,
  type GlassSearchLayer,
} from '@/components/liquid-glass/glass-search'
import { useUIStore } from '@/stores/useUIStore'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { useSettings } from '@/hooks/useSettings'
import { getDevices } from '@/services/deviceService'
import { toast } from '@/lib/toast'
import { useDialogFocus } from '@/lib/useDialogFocus'
import { useT, type TranslationKey } from '@/lib/i18n'

const routeCommands: { path: string; label: TranslationKey; keyword: string; icon: typeof LayoutDashboard }[] = [
  { path: '/', label: 'nav.dashboard', keyword: 'dashboard', icon: LayoutDashboard },
  { path: '/devices', label: 'nav.devices', keyword: 'devices', icon: Smartphone },
  { path: '/files', label: 'nav.files', keyword: 'files', icon: FolderOpen },
  { path: '/terminal', label: 'nav.terminal', keyword: 'terminal', icon: Terminal },
  { path: '/scrcpy', label: 'common.scrcpyHub', keyword: 'scrcpy hub', icon: MonitorPlay },
  { path: '/settings', label: 'nav.settings', keyword: 'settings', icon: Settings },
]

export function CommandPalette() {
  const tr = useT()
  const { commandPaletteOpen, setCommandPaletteOpen, theme, setThemePreference } = useUIStore()
  const { setTheme: persistTheme } = useSettings()
  const navigate = useNavigate()
  const containerRef = useRef<HTMLDivElement>(null)

  const handleToggleTheme = useCallback(() => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark'
    setThemePreference(next)
    void persistTheme(next)
  }, [theme, setThemePreference, persistTheme])

  const handleRefreshDevices = useCallback(async () => {
    setCommandPaletteOpen(false)
    try {
      const nextDevices = await getDevices()
      useDeviceStore.getState().setDevices(nextDevices)
      useDeviceStore.getState().setLastUpdatedAt(Date.now())
      toast.success(tr('common.foundDevices', { count: nextDevices.length }))
    } catch {
      toast.error(tr('common.failedRefreshDevices'))
    }
  }, [setCommandPaletteOpen, tr])

  const handleScreenshot = useCallback(() => {
    setCommandPaletteOpen(false)
    const { activeSerial } = useDeviceStore.getState()
    if (!activeSerial) {
      toast.error(tr('common.noActiveDevice'))
      return
    }
    navigate('/scrcpy')
  }, [setCommandPaletteOpen, navigate, tr])

  // The same ten commands as before, as GlassSearch layers: six navigation
  // targets and four actions. Only the search field's presentation changed.
  const layers = useMemo<GlassSearchLayer[]>(
    () => [
      {
        value: 'navigation',
        label: tr('common.navigation'),
        icon: <LayoutDashboard />,
        items: routeCommands.map(({ path, label, keyword, icon: Icon }) => ({
          value: path,
          label: tr(label),
          icon: <Icon />,
          keywords: [keyword, tr(label).toLowerCase()],
        })),
      },
      {
        value: 'actions',
        label: tr('common.actions'),
        icon: <Bolt />,
        items: [
          {
            value: 'refresh-devices',
            label: tr('common.refreshConnectedDevices'),
            icon: <RefreshCw />,
            keywords: ['refresh', 'reload', 'devices'],
          },
          {
            value: 'open-terminal',
            label: tr('common.openTerminalSession'),
            icon: <Terminal />,
            keywords: ['terminal', 'shell'],
          },
          {
            value: 'screenshot',
            label: tr('common.openScrcpyHub'),
            icon: <Camera />,
            keywords: ['screenshot', 'capture', 'scrcpy'],
          },
          {
            value: 'toggle-theme',
            label: tr(theme === 'dark' ? 'nav.switchToLight' : 'nav.switchToDark'),
            icon: theme === 'dark' ? <Sun /> : <Moon />,
            keywords: ['theme', 'dark', 'light', 'mode'],
          },
        ],
      },
    ],
    [theme, tr],
  )

  const handleAction = useCallback(
    (item: GlassSearchItem, layer: GlassSearchLayer) => {
      if (layer.value === 'navigation') {
        void navigate(item.value)
        setCommandPaletteOpen(false)
        return
      }
      switch (item.value) {
        case 'refresh-devices':
          return handleRefreshDevices()
        case 'open-terminal':
          void navigate('/terminal')
          setCommandPaletteOpen(false)
          return
        case 'screenshot':
          return handleScreenshot()
        case 'toggle-theme':
          handleToggleTheme()
          setCommandPaletteOpen(false)
          return
        default:
          return
      }
    },
    [
      navigate,
      setCommandPaletteOpen,
      handleRefreshDevices,
      handleScreenshot,
      handleToggleTheme,
    ],
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen(!commandPaletteOpen)
      }
      // Ctrl+, opens Settings (platform convention). Unlike the palette
      // itself, it does not fire while typing in a text field.
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        const target = e.target
        const editable =
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        if (!editable) {
          e.preventDefault()
          setCommandPaletteOpen(false)
          void navigate('/settings')
        }
      }
      if (e.key === 'Escape') {
        // GlassSearch eats the first Escape while its field still holds text
        // (or a chosen layer): it clears the field and calls preventDefault.
        // Only close the palette when Escape reached us unhandled.
        if (e.defaultPrevented) return
        setCommandPaletteOpen(false)
      }
    },
    [commandPaletteOpen, setCommandPaletteOpen, navigate],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // The summoned field takes focus so typing starts filtering at once;
  // the hook traps Tab inside and restores focus on close (audit #10).
  useDialogFocus(commandPaletteOpen, containerRef)
  useEffect(() => {
    if (commandPaletteOpen) {
      containerRef.current?.querySelector('input')?.focus()
    }
  }, [commandPaletteOpen])

  if (!commandPaletteOpen) return null

  return (
    <div ref={containerRef} role="dialog" aria-modal="true" aria-label={tr('common.commandPaletteAria')} className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh]">
      <div
        className="fixed inset-0 bg-background/60 backdrop-blur-sm"
        onClick={() => setCommandPaletteOpen(false)}
      />
      <GlassSearch
        arrive
        label={tr('common.searchCommands')}
        placeholder={tr('common.commandPlaceholder')}
        empty={tr('common.noResults')}
        layers={layers}
        onAction={handleAction}
        className="w-full max-w-md"
      />
    </div>
  )
}
