import {
  IconAlertTriangle,
  IconTrash,
} from '@tabler/icons-react'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { useT } from '@/lib/i18n'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  variant?: 'default' | 'destructive'
  onConfirm: () => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  variant = 'default',
  onConfirm,
}: ConfirmDialogProps) {
  const tr = useT()
  const destructive = variant === 'destructive'
  const Icon = destructive ? IconTrash : IconAlertTriangle

  return (
    <GlassDialog alert open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent>
        <div
          className={
            destructive
              ? 'flex items-start gap-4 bg-[color-mix(in_srgb,var(--color-error)_8%,transparent)]'
              : 'flex items-start gap-4'
          }
        >
          <div
            className={
              destructive
                ? 'mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-error)_16%,transparent)] text-[var(--color-text-error)]'
                : 'mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-background-muted)] text-[var(--color-text-secondary)]'
            }
          >
            <Icon size={24} stroke={1.75} />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5 text-left">
            <GlassDialogTitle>{title}</GlassDialogTitle>
            <GlassDialogDescription>{description}</GlassDialogDescription>
          </div>
        </div>

        <GlassDialogFooter>
          <GlassDialogClose>{tr('apps.cancel')}</GlassDialogClose>
          <GlassDialogClose
            variant={destructive ? 'destructive' : 'solid'}
            onClick={onConfirm}
          >
            {confirmLabel ?? tr('apps.confirm')}
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
