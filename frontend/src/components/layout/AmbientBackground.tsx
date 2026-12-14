// Ambient background layer (v3.5.0 effects pass).
//
// Ambient atmosphere colour only (2026-12-12, audit #14): the main
// content panel is opaque, so this gradient is visible in the side-rail
// strip and the panel margin, NOT beneath the glass controls — it does
// not feed the glass refraction. Kept as a restrained brand tint behind
// the rail; letting it show through the panel would need real-device
// contrast verification first. Rendered behind everything in AppShell
// (`-z-10` inside the shell root, whose own background is transparent),
// so on Win11 the Mica backdrop still reads through wherever this layer
// is transparent, and on Win10 / Linux the solid window colour behind it
// is the base instead.
//
// Painted ONLY with what the glass can see (layout.md): linear / radial
// gradients. No conic gradient, no shadow, no ::before / ::after, no CSS
// filter — the glass would not see those. All colour is the app violet
// (#6653ca at several alphas, plus its lighter step #8b80e6); no new hue.
// One step per theme: dark keeps the graphite base visible, light stays
// pale so text contrast is untouched.
import { useUIStore } from '@/stores/useUIStore'
import { AMBIENT_GRADIENTS } from '@/lib/ambientBackground'

export function AmbientBackground() {
  const theme = useUIStore((s) => s.theme)
  return (
    <div
      aria-hidden="true"
      data-testid="ambient-background"
      className="pointer-events-none absolute inset-0 -z-10"
      style={{ backgroundImage: AMBIENT_GRADIENTS[theme] }}
    />
  )
}
