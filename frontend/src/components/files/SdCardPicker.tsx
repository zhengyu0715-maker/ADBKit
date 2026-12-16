import { useState, useEffect } from 'react'
import { IconDeviceSdCard } from '@tabler/icons-react'
import { GlassPopover, GlassPopoverContent, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover'
import { listSdCards } from '@/services/fileService'
import type { SdCard } from '@/lib/types'
import { useT } from '@/lib/i18n'

interface SdCardPickerProps {
  onSelect: (mountPoint: string) => void
  disabled?: boolean
}

export function SdCardPicker({ onSelect, disabled }: SdCardPickerProps) {
  const tr = useT()
  const [cards, setCards] = useState<SdCard[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    listSdCards()
      .then(setCards)
      .catch(() => setCards([]))
      .finally(() => setLoading(false))
  }, [open])

  const externalCards = cards.filter((c) => c.isExternal)

  return (
    <GlassPopover open={open} onOpenChange={setOpen}>
      <GlassPopoverTrigger disabled={disabled}>
        <IconDeviceSdCard className="h-3.5 w-3.5" />
        {tr('files.storage')}
      </GlassPopoverTrigger>
      <GlassPopoverContent over="edge" side="bottom" align="end" className="w-64">
        <>
          {loading && (
            <p className="text-[14px] text-muted-foreground px-2 py-1">{tr('files.detectingVolumes')}</p>
          )}
          {!loading && externalCards.length === 0 && cards.length === 0 && (
            <p className="text-[14px] text-muted-foreground px-2 py-1">
              {tr('files.noStorageVolumes')}
            </p>
          )}
          {!loading && externalCards.length > 0 && (
            <div className="space-y-0.5">
              <p className="text-[14px] font-semibold text-muted-foreground px-2 py-1">
                {tr('files.externalSdCards')}
              </p>
              {externalCards.map((card) => (
                <button
                  key={card.id}
                  onClick={() => {
                    onSelect(card.mountPoint)
                    setOpen(false)
                  }}
                  className="w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-[14px] hover:bg-accent text-left transition-colors cursor-pointer"
                >
                  <IconDeviceSdCard className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{card.description}</span>
                    <span className="block truncate text-[13px] text-muted-foreground font-mono">
                      {card.mountPoint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {!loading && cards.length > 0 && externalCards.length === 0 && (
            <div className="space-y-0.5">
              <p className="text-[14px] font-semibold text-muted-foreground px-2 py-1">
                {tr('files.internalStorage')}
              </p>
              {cards.map((card) => (
                <button
                  key={card.id}
                  onClick={() => {
                    onSelect(card.mountPoint)
                    setOpen(false)
                  }}
                  className="w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-[14px] hover:bg-accent text-left transition-colors cursor-pointer"
                >
                  <IconDeviceSdCard className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{card.description}</span>
                    <span className="block truncate text-[13px] text-muted-foreground font-mono">
                      {card.mountPoint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      </GlassPopoverContent>
    </GlassPopover>
  )
}
