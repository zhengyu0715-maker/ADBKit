import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import DevicesPage from '../DevicesPage'
import { renderRoute } from '@/test-utils'

describe('DevicesPage smoke', () => {
  it('renders without crashing', () => {
    renderRoute(<DevicesPage />)
    expect(document.body).toBeTruthy()
  })

  it('shows the custom-commands card with import even with no device', async () => {
    renderRoute(<DevicesPage />)
    expect(await screen.findByText('Custom commands')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import .bat files' })).toBeEnabled()
  })
})
