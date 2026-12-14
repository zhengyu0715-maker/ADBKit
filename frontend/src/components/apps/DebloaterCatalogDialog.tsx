import { IconDownload, IconFileCode, IconTrash, IconUpload } from '@tabler/icons-react'
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { Badge } from '@astryxdesign/core/Badge'
import type { DebloatCatalogMeta } from '@/lib/types'
import { GLASS_REGULAR_TINT, DIALOG_WIDE_CLASS } from '@/lib/glass'

interface DebloaterCatalogDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  meta: DebloatCatalogMeta | null
  onImport: () => void
  onExportTemplate: () => void
  onClearCustom: () => void
}

export function DebloaterCatalogDialog({
  open,
  onOpenChange,
  meta,
  onImport,
  onExportTemplate,
  onClearCustom,
}: DebloaterCatalogDialogProps) {
  const hasCustom = (meta?.customCount ?? 0) > 0

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className={DIALOG_WIDE_CLASS}>
        <div className="space-y-1.5 text-left">
          <GlassDialogTitle>Debloater Catalog</GlassDialogTitle>
          <GlassDialogDescription>
            Manage built-in and custom JSON package definitions. Built-in critical bootloop protections cannot be overridden.
          </GlassDialogDescription>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[var(--color-background-muted)]/60 p-3">
              <p className="text-[14px] text-[var(--color-text-secondary)]">Built-in</p>
              <p className="mt-0.5 text-[18px] font-bold tabular text-[var(--color-text-primary)]">
                {meta?.builtinCount ?? '-'}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--color-background-muted)]/60 p-3">
              <p className="text-[14px] text-[var(--color-text-secondary)]">Custom JSON</p>
              <p className="mt-0.5 text-[18px] font-bold tabular text-[var(--color-text-primary)]">
                {meta?.customCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--color-background-muted)]/60 p-3">
              <p className="text-[14px] text-[var(--color-text-secondary)]">Protected</p>
              <p className="mt-0.5 text-[18px] font-bold tabular text-[var(--color-text-primary)]">
                {meta?.criticalCount ?? '-'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[var(--color-background-muted)]/40 px-4 py-2.5 text-[14px]">
            <span className="flex items-center gap-2 text-[var(--color-text-secondary)]">
              <IconFileCode size={16} stroke={1.75} />
              Catalog version
            </span>
            <Badge variant="neutral" label={meta?.version ?? '2026.11.27'} />
          </div>

          <div className="rounded-xl bg-[var(--color-background-muted)]/40 p-3.5 text-[14px] text-[var(--color-text-secondary)]">
            <p className="font-semibold text-[var(--color-text-primary)]">Custom JSON schema</p>
            <code className="mt-1 block whitespace-pre-wrap font-mono text-[13px] leading-relaxed">
              {`{ "packages": [{ "packageName": "com.example.app", "appName": "Example", "vendor": "third-party", "category": "Partner Preloads", "risk": "safe", "description": "Optional note" }] }`}
            </code>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <GlassButton
              material="tinted"
              size="md"
              icon={<IconUpload size={16} stroke={1.75} />}
              iconPosition="start"
              onClick={onImport}
              className="bg-[var(--color-accent)] text-[var(--color-on-accent)]"
            >
              Import Custom JSON
            </GlassButton>
            <GlassButton
              tint={GLASS_REGULAR_TINT}
              size="md"
              icon={<IconDownload size={16} stroke={1.75} />}
              iconPosition="start"
              onClick={onExportTemplate}
              
            >
              Export Template
            </GlassButton>
            {hasCustom && (
              <GlassButton
                tint={GLASS_REGULAR_TINT}
                size="md"
                icon={<IconTrash size={16} stroke={1.75} />}
                iconPosition="start"
                onClick={onClearCustom}
                
              >
                Reset Custom
              </GlassButton>
            )}
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}
