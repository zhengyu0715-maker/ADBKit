import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { AmbientBackground } from '../AmbientBackground'
import { AMBIENT_GRADIENTS } from '@/lib/ambientBackground'
import { useUIStore } from '@/stores/useUIStore'

describe('AmbientBackground', () => {
  it('paints only radial violet gradients, one step per theme', () => {
    useUIStore.setState({ theme: 'dark' })
    const { getByTestId, rerender } = render(<AmbientBackground />)
    const layer = getByTestId('ambient-background')

    expect(layer.getAttribute('aria-hidden')).toBe('true')
    expect(layer.className).toContain('pointer-events-none')
    // The CSSOM normalises `0.20` to `0.2` when the style is read back,
    // so assert on the gradient stops instead of exact string equality.
    expect(layer.style.backgroundImage).toContain('radial-gradient(60% 50% at 18% 0%, rgba(102, 83, 202, 0.28)')
    expect(layer.style.backgroundImage).toContain('rgba(139, 128, 230, 0.2)')
    expect(layer.style.backgroundImage).not.toBe(AMBIENT_GRADIENTS.light)

    useUIStore.setState({ theme: 'light' })
    rerender(<AmbientBackground />)
    expect(layer.style.backgroundImage).toContain('rgba(102, 83, 202, 0.16)')
    expect(layer.style.backgroundImage).not.toContain('0.28')
  })

  it('uses nothing the glass cannot see', () => {
    for (const gradients of Object.values(AMBIENT_GRADIENTS)) {
      expect(gradients).toContain('radial-gradient')
      expect(gradients).not.toContain('conic-gradient')
      expect(gradients).not.toContain('blur(')
      expect(gradients).not.toContain('drop-shadow')
      // Violet only: every colour stop is #6653ca / #8b80e6 at an alpha.
      expect(gradients).toMatch(/rgba\(102, 83, 202/g)
    }
  })
})
