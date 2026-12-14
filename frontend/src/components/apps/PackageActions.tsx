import { useState } from 'react'
import {
  IconDotsVertical,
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
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'

interface PackageActionsProps {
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
}

export function PackageActions({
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
}: PackageActionsProps) {
  const [open, setOpen] = useState(false)

  const run = (fn: (name: string) => void) => () => {
    setOpen(false)
    fn(packageName)
  }

  return (
    <GlassDropdownMenu open={open} onOpenChange={setOpen}>
      <GlassDropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={isBusy}
          aria-label={`Actions for ${packageName}`}
          className="flex size-10 items-center justify-center rounded-full text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-background-muted)] hover:text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)] disabled:opacity-40"
        >
          <IconDotsVertical size={20} stroke={1.75} />
        </button>
      </GlassDropdownMenuTrigger>
      <GlassDropdownMenuContent align="end" className="w-64">
        <div className="border-b border-border/40 px-4 pb-2.5 pt-2">
          <p className="truncate text-[14px] font-bold tracking-tight text-[var(--color-text-primary)]">
            {packageName}
          </p>
          <p className="mt-0.5 text-[14px] text-[var(--color-text-secondary)]">
            {isEnabled ? 'Enabled' : 'Disabled'} app
          </p>
        </div>
        <GlassDropdownMenuItem onSelect={run(onPermissions)}>
          <IconShieldLock />
          Permissions
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onDetails)}>
          <IconInfoCircle />
          Details
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onLaunch)}>
          <IconPlayerPlay />
          Launch
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onForceStop)}>
          <IconSquare />
          Force stop
        </GlassDropdownMenuItem>
        <GlassDropdownMenuSeparator />
        <GlassDropdownMenuItem onSelect={run(onToggleEnabled)}>
          {isEnabled ? <IconEyeOff /> : <IconEye />}
          {isEnabled ? 'Disable' : 'Enable'}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onClearData)}>
          <IconEraser />
          <span className="flex w-full items-center gap-2">
            Clear data
            <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">data & cache</span>
          </span>
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onPullApk)}>
          <IconDownload />
          Export APK
        </GlassDropdownMenuItem>
        <GlassDropdownMenuSeparator />
        <GlassDropdownMenuItem destructive onSelect={run(onUninstall)}>
          <IconTrash />
          <span className="flex w-full items-center gap-2">
            Uninstall
            <span className="ml-auto text-[14px] opacity-70">removes app</span>
          </span>
        </GlassDropdownMenuItem>
      </GlassDropdownMenuContent>
    </GlassDropdownMenu>
  )
}
