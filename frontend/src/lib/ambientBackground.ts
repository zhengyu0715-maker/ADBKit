// Ambient background gradients (v3.5.0 effects pass).
//
// Kept in a plain module (not the component file) so the component file
// only exports the component (react/only-export-components). Painted ONLY
// with what the glass can see (layout.md): radial gradients. No conic
// gradient, no shadow, no ::before / ::after, no CSS filter.

/** Radial violet washes, back to front. Kept translucent so Mica (Win11)
 *  or the solid window colour (Win10 / Linux) still shows through. */
export const AMBIENT_GRADIENTS = {
  dark: [
    'radial-gradient(60% 50% at 18% 0%, rgba(102, 83, 202, 0.28), transparent 70%)',
    'radial-gradient(50% 40% at 85% 12%, rgba(139, 128, 230, 0.20), transparent 70%)',
    'radial-gradient(70% 60% at 50% 110%, rgba(102, 83, 202, 0.16), transparent 70%)',
  ].join(', '),
  light: [
    'radial-gradient(60% 50% at 18% 0%, rgba(102, 83, 202, 0.16), transparent 70%)',
    'radial-gradient(50% 40% at 85% 12%, rgba(102, 83, 202, 0.12), transparent 70%)',
    'radial-gradient(70% 60% at 50% 110%, rgba(139, 128, 230, 0.14), transparent 70%)',
  ].join(', '),
} as const
