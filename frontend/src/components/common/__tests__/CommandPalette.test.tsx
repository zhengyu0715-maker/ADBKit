import { renderRoute } from '@/test-utils'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { CommandPalette } from '../CommandPalette'
import { useUIStore } from '@/stores/useUIStore'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { getDevices } from '@/services/deviceService'

// Route probe: the palette navigates with useNavigate, so the test reads
// the router location instead of the window URL.
function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location">{location.pathname}</span>
}

function renderPalette() {
  return renderRoute(
    <>
      <LocationProbe />
      <CommandPalette />
    </>,
  )
}

function searchBox() {
  return screen.getByRole('combobox', { name: 'Search commands' })
}

async function typeQuery(query: string) {
  fireEvent.change(searchBox(), { target: { value: query } })
  await waitFor(() => {
    expect(screen.getAllByRole('option').length).toBeGreaterThan(0)
  })
}

describe('CommandPalette (GlassSearch)', () => {
  beforeEach(() => {
    useUIStore.setState({ commandPaletteOpen: true, theme: 'dark' })
    useDeviceStore.setState({ devices: [], activeSerial: '' })
    vi.mocked(getDevices).mockResolvedValue([])
  })

  afterEach(() => {
    useUIStore.setState({ commandPaletteOpen: false, theme: 'dark' })
    vi.clearAllMocks()
  })

  it('renders the search field focused with the original placeholder', () => {
    renderPalette()
    const input = searchBox()
    expect(input).toHaveAttribute('placeholder', 'Type a command or search...')
    expect(input).toHaveFocus()
  })

  it('keeps every navigation command, reachable by typing', async () => {
    renderPalette()
    const cases: Array<[string, string]> = [
      ['dashboard', 'DashboardNavigation'],
      ['devices', 'DevicesNavigation'],
      ['files', 'FilesNavigation'],
      ['terminal', 'TerminalNavigation'],
      ['scrcpy', 'Scrcpy HubNavigation'],
      ['settings', 'SettingsNavigation'],
    ]
    for (const [query, label] of cases) {
      await typeQuery(query)
      expect(screen.getByRole('option', { name: label })).toBeInTheDocument()
      fireEvent.change(searchBox(), { target: { value: '' } })
    }
  })

  it('keeps every action command, reachable by typing', async () => {
    renderPalette()
    const cases: Array<[string, string]> = [
      ['refresh', 'Refresh connected devicesActions'],
      ['terminal session', 'Open terminal sessionActions'],
      ['screenshot', 'Open Scrcpy HubActions'],
      ['theme', 'Switch to light modeActions'],
    ]
    for (const [query, label] of cases) {
      await typeQuery(query)
      expect(screen.getByRole('option', { name: label })).toBeInTheDocument()
      fireEvent.change(searchBox(), { target: { value: '' } })
    }
  })

  it('shows no results for an unknown query', async () => {
    renderPalette()
    fireEvent.change(searchBox(), { target: { value: 'zzz-no-such-command' } })
    await waitFor(() => {
      expect(screen.getByText('No results found.')).toBeInTheDocument()
    })
    expect(screen.queryAllByRole('option')).toHaveLength(0)
  })

  it('navigates with arrow keys + Enter, and closes', async () => {
    renderPalette()
    await typeQuery('term')
    fireEvent.keyDown(searchBox(), { key: 'ArrowDown' })
    fireEvent.keyDown(searchBox(), { key: 'Enter' })
    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/terminal')
    })
    expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()
  })

  it('runs Refresh devices from the keyboard and closes', async () => {
    renderPalette()
    await typeQuery('refresh')
    fireEvent.keyDown(searchBox(), { key: 'Enter' })
    await waitFor(() => {
      expect(getDevices).toHaveBeenCalled()
    })
    expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()
  })

  it('toggles the theme (dark -> light) and closes', async () => {
    renderPalette()
    await typeQuery('theme')
    fireEvent.click(screen.getByRole('option', { name: /Switch to light mode/ }))
    await waitFor(() => {
      expect(useUIStore.getState().theme).toBe('light')
    })
    expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()
  })

  it('first Escape clears the query and keeps the palette; second Escape closes it', async () => {
    renderPalette()
    await typeQuery('dev')
    fireEvent.keyDown(searchBox(), { key: 'Escape' })
    await waitFor(() => {
      expect(searchBox()).toHaveValue('')
    })
    expect(searchBox()).toBeInTheDocument()
    fireEvent.keyDown(searchBox(), { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()
    })
  })

  it('Ctrl+K toggles the palette', () => {
    renderPalette()
    expect(searchBox()).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('combobox', { name: 'Search commands' })).toBeInTheDocument()
  })

  it('opens the Scrcpy Hub action when a device is active', async () => {
    useDeviceStore.setState({ activeSerial: 'ABC123' })
    renderPalette()
    await typeQuery('screenshot')
    fireEvent.click(screen.getByRole('option', { name: /Open Scrcpy Hub/ }))
    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/scrcpy')
    })
  })
})
