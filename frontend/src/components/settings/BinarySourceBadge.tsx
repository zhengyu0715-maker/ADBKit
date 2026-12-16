import { useT, type TranslationKey } from '@/lib/i18n'

const LABEL: Record<string, TranslationKey> = {
  config: 'settings.sourceConfig',
  'system-path': 'settings.sourceSystemPath',
  'app-data': 'settings.sourceManaged',
  'common-path': 'settings.sourceDiscovered',
}

interface BinarySourceBadgeProps {
  source?: string
}

export function BinarySourceBadge({ source }: BinarySourceBadgeProps) {
  const tr = useT()
  if (!source) return null
  return (
    <span className="text-[14px] text-[var(--color-text-secondary)]">
      {LABEL[source] ? tr(LABEL[source]) : source}
    </span>
  )
}