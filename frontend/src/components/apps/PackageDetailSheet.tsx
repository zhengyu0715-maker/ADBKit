import { useState, useEffect } from 'react'
import { IconX } from '@tabler/icons-react'
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import { Skeleton } from '@astryxdesign/core/Skeleton'
import type { PackageDetails } from '@/lib/types'
import { DIALOG_WIDE_CLASS } from '@/lib/glass'
import { t, useT } from '@/lib/i18n'

interface PackageDetailSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  packageName: string
  onFetchDetails: (name: string) => Promise<PackageDetails | null>
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return t('apps.notAvailable')
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <span className="text-[15px] text-[var(--color-text-secondary)]">{label}</span>
      <span className="text-[18px] font-semibold tracking-tight tabular text-[var(--color-text-primary)]">
        {value}
      </span>
    </div>
  )
}

export function PackageDetailSheet({
  open,
  onOpenChange,
  packageName,
  onFetchDetails,
}: PackageDetailSheetProps) {
  const tr = useT()
  const [details, setDetails] = useState<PackageDetails | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !packageName) {
      setDetails(null)
      return
    }
    let cancelled = false
    setLoading(true)
    onFetchDetails(packageName).then((result) => {
      if (!cancelled) {
        setDetails(result)
        setLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [open, packageName])

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className={DIALOG_WIDE_CLASS}>
        <div className="flex items-start justify-between gap-4">
          <GlassDialogTitle className="break-all">{packageName}</GlassDialogTitle>
          <button
            type="button"
            aria-label={tr('apps.close')}
            onClick={() => onOpenChange(false)}
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-text-secondary)] outline-none hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
          >
            <IconX size={16} stroke={1.75} />
          </button>
        </div>

        <div className="py-3">
          {loading ? (
            <div className="space-y-5 py-4">
              <Skeleton height={20} width="66.666667%" radius={2} />
              <Skeleton height={20} width="50%" radius={2} />
              <Skeleton height={20} width="60%" radius={2} />
              <Skeleton height={20} width="50%" radius={2} />
            </div>
          ) : details ? (
            <div className="divide-y divide-border/40">
              <StatRow label={tr('apps.version')} value={details.versionName || t('apps.notAvailable')} />
              {details.versionCode && (
                <StatRow label={tr('apps.versionCode')} value={details.versionCode} />
              )}
              <StatRow label={tr('apps.apkSize')} value={formatBytes(details.apkSizeBytes)} />
              <StatRow label={tr('apps.dataSize')} value={formatBytes(details.dataSizeBytes)} />
              <StatRow label={tr('apps.totalSize')} value={formatBytes(details.totalSizeBytes)} />
            </div>
          ) : (
            <p className="py-4 text-[15px] text-[var(--color-text-secondary)]">
              {tr('apps.loadDetailsFailed')}
            </p>
          )}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  )
}
