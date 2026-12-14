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
          Permissions
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onDetails)}>
          <IconInfoCircle />
          Details
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onLaunch)}>
          <IconPlayerPlay />
          Launch
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onForceStop)}>
          <IconSquare />
          Force stop
        </GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuItem onSelect={run(onToggleEnabled)}>
          {isEnabled ? <IconEyeOff /> : <IconEye />}
          {isEnabled ? 'Disable' : 'Enable'}
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onClearData)}>
          <IconEraser />
          <span className="flex w-full items-center gap-2">
            Clear data
            <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">data & cache</span>
          </span>
        </GlassMenuItem>
        <GlassMenuItem onSelect={run(onPullApk)}>
          <IconDownload />
          Export APK
        </GlassMenuItem>
        <GlassMenuSeparator />
        <GlassMenuItem destructive onSelect={run(onUninstall)}>
          <IconTrash />
          <span className="flex w-full items-center gap-2">
            Uninstall
            <span className="ml-auto text-[14px] opacity-70">removes app</span>
          </span>
        </GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
  )
}
