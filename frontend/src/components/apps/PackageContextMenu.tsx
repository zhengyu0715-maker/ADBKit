import type { ReactNode } from 'react'
import {
  IconPlayerPlay,
  IconSquare,
  IconEye,
  IconEyeOff,
  IconTrash,
  IconDownload,
  IconEraser,
  IconInfoCircle,
  IconShieldLock,
} from '@tabler/icons-react'
import { MenuContextTrigger } from '@ui-sdk/react/menu'
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuItem,
  GlassMenuLabel,
  GlassMenuSeparator,
} from '@/components/liquid-glass/glass-menu'
import { useT } from '@/lib/i18n'

interface PackageContextMenuProps {
  packageName: string
  isEnabled: boolean
  isBusy: boolean
  onPermissions: (name: string) => void
  onDetails: (name: string) => void
  onLaunch: (name: string) => void
  onForceStop: (name: string) => void
  onToggleEnabled: (name: string) => void
  onClearData: (name: string) => void
  onPullApk: (name: string) => void
  onUninstall: (name: string) => void
  children: ReactNode
}

// The package row's right-click menu (2026-12-12, audit #17): exactly the
// row's ⋮ menu set, order and labels (PackageActions), matching the Files
// rows' context-menu parity. A busy row gets no menu — and no native
// browser menu either; the app suppresses that globally.
export function PackageContextMenu({
  packageName,
  isEnabled,
  isBusy,
  onPermissions,
  onDetails,
  onLaunch,
  onForceStop,
  onToggleEnabled,
  onClearData,
  onPullApk,
  onUninstall,
  children,
}: PackageContextMenuProps) {
  const tr = useT()
  const run = (fn: (name: string) => void) => () => fn(packageName)
  return (
    <GlassMenu>
      <MenuContextTrigger disabled={isBusy}>{children}</MenuContextTrigger>
      <GlassMenuContent side="bottom" align="start">
        <GlassMenuGroup>
          <GlassMenuLabel className="truncate">{packageName}</GlassMenuLabel>
        </GlassMenuGroup>
        <GlassMenuItem onSelect={run(onPermissions)}>
          <IconShieldLock />
          {tr('apps.permissions')}
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onDetails)}>
          <IconInfoCircle />
          {tr('apps.details')}
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onLaunch)}>
          <IconPlayerPlay />
          {tr('apps.launch')}
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onForceStop)}>
          <IconSquare />
          {tr('apps.forceStop')}
        </GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuItem onSelect={run(onToggleEnabled)}>
          {isEnabled ? <IconEyeOff /> : <IconEye />}
          {isEnabled ? tr('apps.disable') : tr('apps.enable')}
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onClearData)}>
          <IconEraser />
          <span className="flex w-full items-center gap-2">
            {tr('apps.clearData')}
            <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">{tr('apps.dataAndCache')}</span>
          </span>
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onPullApk)}>
          <IconDownload />
          {tr('apps.exportApk')}
        </GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuItem destructive onSelect={run(onUninstall)}>
          <IconTrash />
          <span className="flex w-full items-center gap-2">
            {tr('apps.uninstall')}
            <span className="ml-auto text-[14px] opacity-70">{tr('apps.uninstallHint')}</span>
          </span>
        </GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
  )
}
