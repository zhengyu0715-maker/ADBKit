import type { ScrcpyCodecSupport } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MarqueeText } from './MarqueeText'
import { t, useT } from '@/lib/i18n'

export function encoderTooltip(codec: {
  hardware: boolean
  vendor: boolean
  softwareOnly: boolean
  aliasOf: string
  encoderName: string
}): string {
  if (codec.aliasOf) {
    return t('scrcpy.encoderAliasTooltip', { name: codec.aliasOf })
  }
  if (codec.hardware && codec.vendor) {
    return t('scrcpy.encoderVendorHwTooltip')
  }
  if (codec.hardware) {
    return t('scrcpy.encoderHwTooltip')
  }
  return t('scrcpy.encoderSwTooltip')
}

export function EncoderRow({ codec }: { codec: ScrcpyCodecSupport }) {
  const tr = useT()
  const isAlias = codec.aliasOf && codec.aliasOf.length > 0
  return (
    <div
      title={encoderTooltip(codec)}
      className={cn(
        'flex flex-col gap-1 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--color-background-card)]/60',
        isAlias && 'opacity-60',
      )}
    >
      <div className="flex items-center gap-3">
        <span className={cn('shrink-0 font-mono text-[15px] font-semibold text-[var(--color-text-primary)]', isAlias && 'line-through')}>
          {codec.codec}
        </span>
        {codec.recommended && !isAlias && (
          <span className="ml-auto shrink-0 text-[14px] font-semibold text-[var(--color-accent)]">{tr('scrcpy.recommended')}</span>
        )}
        {!isAlias && (
          <span
            className={cn(
              'shrink-0 text-[14px] font-semibold',
              !codec.recommended && 'ml-auto',
              codec.hardware ? 'text-[var(--color-text-success)]' : 'text-[var(--color-text-secondary)]',
            )}
          >
            {codec.hardware ? 'HW' : 'SW'}
          </span>
        )}
      </div>
      <MarqueeText
        title={codec.encoderName}
        className={cn('font-mono text-[13px] text-[var(--color-text-secondary)]', isAlias && 'line-through')}
      >
        {codec.encoderName}
      </MarqueeText>
    </div>
  )
}

export function EncoderLegend() {
  const tr = useT()
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] leading-relaxed text-[var(--color-text-secondary)]">
      <span>
        <span className="font-semibold text-[var(--color-text-success)]">HW</span> {tr('scrcpy.legendHardware')}
      </span>
      <span>
        <span className="font-semibold">SW</span> {tr('scrcpy.legendSoftware')}
      </span>
      <span>
        <span className="font-semibold text-[var(--color-accent)]">{tr('scrcpy.recommended')}</span> {tr('scrcpy.legendBestPick')}
      </span>
      <span>{tr('scrcpy.legendAlias')}</span>
    </p>
  )
}