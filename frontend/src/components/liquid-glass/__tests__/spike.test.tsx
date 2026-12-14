// Spike (v3.5.0 liquid-glass): the copied liquid-glass components must
// import and render in an environment without WebGL2 (jsdom), falling back
// to their CSS appearance instead of crashing. Real refraction can only be
// verified in the Windows desktop binary (see 真机待验清单).
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GlassBadge } from '@/components/liquid-glass/glass-badge'
import { GlassCard } from '@/components/liquid-glass/glass-card'

describe('liquid-glass spike', () => {
  it('renders GlassCard content without WebGL2', () => {
    render(
      <GlassCard material="tinted" className="bg-[var(--color-accent)]">
        <span>spike card</span>
      </GlassCard>,
    )
    expect(screen.getByText('spike card')).toBeInTheDocument()
  })

  it('renders GlassBadge content without WebGL2', () => {
    // GlassBadge flows its text through the lens (marquee duplicates +
    // an sr-only copy), so assert on all matches, not a single one.
    render(<GlassBadge>New</GlassBadge>)
    expect(screen.getAllByText('New').length).toBeGreaterThan(0)
  })
})
