import type { ReactNode } from 'react'
import type { ScrcpyOptions } from '@/lib/types'
import { useT, type TranslationKey } from '@/lib/i18n'
import { Selector } from '@astryxdesign/core/Selector'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import {
  IconVideo,
  IconCpu,
  IconMaximize,
  IconGauge,
  IconFrame,
} from "@tabler/icons-react"

interface QualityControlsProps {
  options: ScrcpyOptions
  onOptionChange: (key: string, value: number | string | boolean) => void
}

const VIDEO_CODECS: { value: string; label: string; descriptionKey: TranslationKey }[] = [
  { value: 'h264', label: 'H.264', descriptionKey: 'scrcpy.videoCodecH264Desc' },
  { value: 'h265', label: 'H.265', descriptionKey: 'scrcpy.videoCodecH265Desc' },
  { value: 'av1', label: 'AV1', descriptionKey: 'scrcpy.videoCodecAv1Desc' },
  { value: 'vp8', label: 'VP8', descriptionKey: 'scrcpy.videoCodecVp8Desc' },
  { value: 'vp9', label: 'VP9', descriptionKey: 'scrcpy.videoCodecVp9Desc' },
]

const HW_DECODING: { value: string; labelKey: TranslationKey; descriptionKey: TranslationKey }[] = [
  { value: 'auto', labelKey: 'scrcpy.hwDecodingAuto', descriptionKey: 'scrcpy.hwDecodingAutoDesc' },
  { value: 'disabled', labelKey: 'scrcpy.hwDecodingDisabled', descriptionKey: 'scrcpy.hwDecodingDisabledDesc' },
]

const inputClass =
  'h-11 w-full rounded-full bg-[var(--color-background-card)] px-4 text-[15px] text-[var(--color-text-primary)] outline-none transition-colors placeholder:text-[var(--color-text-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]'
const keycapClass =
  'h-11 w-24 shrink-0 rounded-full bg-[var(--color-background-card)] text-center font-mono text-[14px] text-[var(--color-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]'

function Tile({
  icon,
  label,
  readout,
  children,
}: {
  icon: ReactNode
  label: string
  readout?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-3 rounded-xl bg-[var(--color-surface-inset)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold text-[var(--color-text-primary)]">
          <span className="text-[var(--color-text-secondary)]">{icon}</span>
          {label}
        </p>
        {readout && (
          <span className="shrink-0 font-mono text-[14px] text-[var(--color-text-secondary)] tabular-nums">{readout}</span>
        )}
      </div>
      {children}
    </div>
  )
}

export function QualityControls({ options, onOptionChange }: QualityControlsProps) {
  const tr = useT()
  const codec = VIDEO_CODECS.find((c) => c.value === (options.video_codec || 'h264'))
  const hwDec = HW_DECODING.find((c) => c.value === (options.hw_dec || 'auto'))

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        <Tile icon={<IconVideo size={18} stroke={1.75} />} label={tr('scrcpy.videoCodec')}>
          <Selector
            label={tr('scrcpy.videoCodec')}
            isLabelHidden
            value={options.video_codec || 'h264'}
            onChange={(v) => onOptionChange('video_codec', String(v))}
            options={VIDEO_CODECS.map(({ value, label }) => ({ value, label }))}
          />
          <p className="text-[14px] leading-relaxed text-[var(--color-text-secondary)]">{codec && tr(codec.descriptionKey)}</p>
        </Tile>

        <Tile icon={<IconCpu size={18} stroke={1.75} />} label={tr('scrcpy.hwDecoding')}>
          <Selector
            label={tr('scrcpy.hwDecoding')}
            isLabelHidden
            value={options.hw_dec || 'auto'}
            onChange={(v) => onOptionChange('hw_dec', v === 'auto' ? '' : String(v))}
            options={HW_DECODING.map(({ value, labelKey }) => ({ value, label: tr(labelKey) }))}
          />
          <p className="text-[14px] leading-relaxed text-[var(--color-text-secondary)]">{hwDec && tr(hwDec.descriptionKey)}</p>
        </Tile>

        <Tile
          icon={<IconMaximize size={18} stroke={1.75} />}
          label={tr('scrcpy.maxResolution')}
          readout={options.max_size === 0 ? tr('scrcpy.unlimited') : `${options.max_size}px`}
        >
          <input
            id="max-size"
            type="number"
            min={0}
            step={64}
            value={options.max_size}
            onChange={(e) => onOptionChange('max_size', Number(e.target.value) || 0)}
            placeholder={tr('scrcpy.placeholderUnlimited')}
            aria-label={tr('scrcpy.maxResolution')}
            className={inputClass}
          />
        </Tile>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Tile
          icon={<IconGauge size={18} stroke={1.75} />}
          label={tr('scrcpy.videoBitrate')}
          readout={options.bit_rate === 0 ? tr('scrcpy.defaultValue') : `${(options.bit_rate / 1_000_000).toFixed(1)} Mbps`}
        >
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <RangeSlider
                label={tr('scrcpy.videoBitrate')}
                showValue={false}
                min={0}
                max={20_000_000}
                step={500_000}
                value={options.bit_rate}
                onChange={(v) => onOptionChange('bit_rate', v)}
              />
            </div>
            <input
              type="number"
              min={0}
              max={20}
              step={0.1}
              aria-label={tr('scrcpy.videoBitrateAria')}
              value={options.bit_rate === 0 ? 0 : Number((options.bit_rate / 1_000_000).toFixed(1))}
              onChange={(e) => {
                const mbps = parseFloat(e.target.value) || 0
                onOptionChange('bit_rate', Math.round(mbps * 1_000_000))
              }}
              className={keycapClass}
            />
          </div>
        </Tile>

        <Tile
          icon={<IconFrame size={18} stroke={1.75} />}
          label={tr('scrcpy.maxFps')}
          readout={options.max_fps === 0 ? tr('scrcpy.unlimited') : `${options.max_fps} FPS`}
        >
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <RangeSlider
                label={tr('scrcpy.maxFps')}
                showValue={false}
                min={0}
                max={120}
                step={5}
                value={options.max_fps}
                onChange={(v) => onOptionChange('max_fps', v)}
              />
            </div>
            <input
              type="number"
              min={0}
              max={120}
              aria-label={tr('scrcpy.maxFpsAria')}
              value={options.max_fps}
              onChange={(e) => onOptionChange('max_fps', Number(e.target.value) || 0)}
              className={keycapClass}
            />
          </div>
        </Tile>
      </div>
    </div>
  )
}