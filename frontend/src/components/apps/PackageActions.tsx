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
import { useT } from '@/lib/i18n'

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
  const tr = useT()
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
          aria-label={tr('apps.actionsFor', { name: packageName })}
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
            {isEnabled ? tr('apps.enabledApp') : tr('apps.disabledApp')}
          </p>
        </div>
        <GlassDropdownMenuItem onSelect={run(onPermissions)}>
          <IconShieldLock />
          {tr('apps.permissions')}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onDetails)}>
          <IconInfoCircle />
          {tr('apps.details')}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onLaunch)}>
          <IconPlayerPlay />
          {tr('apps.launch')}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onForceStop)}>
          <IconSquare />
          {tr('apps.forceStop')}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuSeparator />
        <GlassDropdownMenuItem onSelect={run(onToggleEnabled)}>
          {isEnabled ? <IconEyeOff /> : <IconEye />}
          {isEnabled ? tr('apps.disable') : tr('apps.enable')}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onClearData)}>
          <IconEraser />
          <span className="flex w-full items-center gap-2">
            {tr('apps.clearData')}
            <span className="ml-auto text-[14px] text-[var(--color-text-secondary)]">{tr('apps.dataAndCache')}</span>
          </span>
        </GlassDropdownMenuItem>
        <GlassDropdownMenuItem onSelect={run(onPullApk)}>
          <IconDownload />
          {tr('apps.exportApk')}
        </GlassDropdownMenuItem>
        <GlassDropdownMenuSeparator />
        <GlassDropdownMenuItem destructive onSelect={run(onUninstall)}>
          <IconTrash />
          <span className="flex w-full items-center gap-2">
            {tr('apps.uninstall')}
            <span className="ml-auto text-[14px] opacity-70">{tr('apps.uninstallHint')}</span>
          </span>
        </GlassDropdownMenuItem>
      </GlassDropdownMenuContent>
    </GlassDropdownMenu>
  )
}
