// Shared constants for the v3.5.0 liquid-glass remodel.
//
// GLASS_ACCENT: the violet accent as a literal colour. Glass components that
// take a `color` prop (Switch / Checkbox) only accept hex / rgb() / colour
// names, NOT CSS variables, so the value lives here as one constant and
// call sites import it instead of hardcoding '#6653ca' everywhere.
// Main buttons use `material="tinted"` + `bg-[var(--color-accent)]` instead
// (never `bg-accent`: in ADBKit that name resolves to a grey surface).
export const GLASS_ACCENT = '#6653ca'

// The glass text-size scope fix lives in index.css (`[data-glass-host]`
// restores --text-sm to 0.875rem); see the comment there.

// Ordinary glass controls use the kit's `clear` material as ADBKit's Apple
// "regular" equivalent (2026-12-12 HIG batch): colourless fill at ~65% tint
// cover with frost, edge highlight and shadow define the pill; labels stay
// monochrome. Only the screen's primary action takes the violet accent
// (tinted + bg-[var(--color-accent)]). See DESIGN.md "Liquid glass".
export const GLASS_REGULAR_TINT = 0.65

// GlassDialogClose variant="solid" is hardcoded Apple blue in the vendored
// kit; this class override (important, both tones) repaints it violet-ink
// accent without touching vendored files.
export const DIALOG_CONFIRM_CLASS =
  'bg-[var(--color-accent)]! text-[var(--color-on-accent)]! group-data-[glass-tone=dark]/glass:bg-[var(--color-accent)]!'

// Content-heavy dialogs (lists, catalogues, pickers) get the wide tier;
// plain confirmations keep the kit's 28rem. Important width beats the
// kit's fixed WIDTH class without editing vendored code.
export const DIALOG_WIDE_CLASS = 'w-[min(38rem,calc(100%-2rem))]!'
