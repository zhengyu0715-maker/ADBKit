import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AboutPanel } from '../AboutPanel'
import { Browser } from '@wailsio/runtime'

vi.mock('@wailsio/runtime', () => ({
  Browser: { OpenURL: vi.fn() },
}))

const mockedOpenURL = vi.mocked(Browser.OpenURL)

describe('AboutPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('has no update check entry, only the release page button (v3.6.1)', () => {
    render(<AboutPanel />)
    expect(screen.queryByRole('button', { name: 'Check for updates' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Download and install' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Open release page to download' }),
    ).toBeInTheDocument()
  })

  it('opens the GitHub release page on click', () => {
    render(<AboutPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'Open release page to download' }))
    expect(mockedOpenURL).toHaveBeenCalledWith(
      'https://github.com/zhengyu0715-maker/ADBKit/releases/latest',
    )
  })
})
