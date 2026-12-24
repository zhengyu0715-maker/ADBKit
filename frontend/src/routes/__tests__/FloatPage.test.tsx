import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FloatPage } from '../FloatPage'
import { useUIStore } from '@/stores/useUIStore'

const mocks = vi.hoisted(() => ({
  getBatTabs: vi.fn().mockResolvedValue([]),
  runBatFile: vi.fn().mockResolvedValue({ name: 'x', success: true, results: [] }),
  getDevices: vi.fn().mockResolvedValue([]),
  getActiveSerial: vi.fn().mockResolvedValue(''),
  getAppConfig: vi.fn().mockResolvedValue({ theme: 'dark' }),
  getFloatSelection: vi.fn().mockResolvedValue({ tabId: '', paths: [] }),
  hideFloatWindow: vi.fn().mockResolvedValue(undefined),
  minimise: vi.fn().mockResolvedValue(undefined),
  systemTransparencyEnabled: vi.fn().mockResolvedValue(true),
}))

vi.mock('../../../bindings/ADBKit/internal/app/app', () => ({
  SystemTransparencyEnabled: mocks.systemTransparencyEnabled,
}))

vi.mock('@wailsio/runtime', () => ({
  Window: { Minimise: mocks.minimise },
}))

vi.mock('@/services/customCmdService', () => ({
  getBatTabs: mocks.getBatTabs,
  runBatFile: mocks.runBatFile,
}))

vi.mock('@/services/deviceService', () => ({
  getDevices: mocks.getDevices,
  getActiveSerial: mocks.getActiveSerial,
}))

vi.mock('@/services/settingsService', () => ({
  getAppConfig: mocks.getAppConfig,
}))

vi.mock('@/services/floatWindowService', () => ({
  getFloatSelection: mocks.getFloatSelection,
  hideFloatWindow: mocks.hideFloatWindow,
}))

const tabs = [
  {
    id: 't1',
    name: 'Phone',
    groups: [
      {
        name: 'Basics',
        entries: [
          { name: 'Reboot', path: '/a/reboot.bat', commandCount: 1 },
          { name: 'Wipe', path: '/a/wipe.bat', commandCount: 2 },
        ],
      },
    ],
  },
]

describe('FloatPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getBatTabs.mockResolvedValue(tabs)
    mocks.getAppConfig.mockResolvedValue({ theme: 'dark' })
    mocks.getFloatSelection.mockResolvedValue({ tabId: '', paths: [] })
    mocks.getDevices.mockResolvedValue([])
    mocks.getActiveSerial.mockResolvedValue('')
    mocks.systemTransparencyEnabled.mockResolvedValue(true)
    delete document.documentElement.dataset.transparency
    delete document.body.dataset.floatWindow
  })

  it('shows the saved commands and runs one against the active device', async () => {
    mocks.getFloatSelection.mockResolvedValue({
      tabId: 't1',
      paths: ['/a/reboot.bat', '/a/wipe.bat'],
    })
    mocks.getDevices.mockResolvedValue([
      { serial: 'ABC', state: 'device', mode: 'adb' },
    ])
    mocks.getActiveSerial.mockResolvedValue('ABC')
    render(<FloatPage />)

    const reboot = await screen.findByRole('button', { name: 'Reboot' })
    expect(screen.getByRole('button', { name: 'Wipe' })).toBeInTheDocument()
    expect(screen.getByText('Phone')).toBeInTheDocument()

    fireEvent.click(reboot)
    await waitFor(() =>
      expect(mocks.runBatFile).toHaveBeenCalledWith('ABC', '/a/reboot.bat'),
    )
  })

  it('greys out the commands and hints when no device is connected', async () => {
    mocks.getFloatSelection.mockResolvedValue({
      tabId: 't1',
      paths: ['/a/reboot.bat'],
    })
    render(<FloatPage />)

    await screen.findByRole('button', { name: 'Reboot' })
    expect(screen.getByText(/No device connected/)).toBeInTheDocument()
  })

  it('shows the no-selection hint when nothing is picked', async () => {
    render(<FloatPage />)
    await waitFor(() =>
      expect(screen.getByText(/No commands picked yet/)).toBeInTheDocument(),
    )
  })

  it('drops saved paths that no longer exist in the tab', async () => {
    mocks.getFloatSelection.mockResolvedValue({
      tabId: 't1',
      paths: ['/a/reboot.bat', '/a/gone.bat'],
    })
    mocks.getDevices.mockResolvedValue([
      { serial: 'ABC', state: 'device', mode: 'adb' },
    ])
    mocks.getActiveSerial.mockResolvedValue('ABC')
    render(<FloatPage />)

    await screen.findByRole('button', { name: 'Reboot' })
    expect(screen.queryByRole('button', { name: 'Wipe' })).not.toBeInTheDocument()
  })

  it('follows a theme change in the main window on the next poll', async () => {
    render(<FloatPage />)
    await waitFor(() =>
      expect(screen.getByText(/No commands picked yet/)).toBeInTheDocument(),
    )
    expect(useUIStore.getState().theme).toBe('dark')

    // Main window switched to light; the next poll (focus refresh) picks it up.
    mocks.getAppConfig.mockResolvedValue({ theme: 'light' })
    fireEvent(window, new Event('focus'))
    await waitFor(() =>
      expect(useUIStore.getState().theme).toBe('light'),
    )
  })

  it('syncs transparency-off onto its own document and clears it when re-enabled', async () => {
    mocks.systemTransparencyEnabled.mockResolvedValue(false)
    const { container } = render(<FloatPage />)
    await waitFor(() =>
      expect(document.documentElement.dataset.transparency).toBe('off'),
    )
    expect(document.body.dataset.floatWindow).toBe('true')
    expect(container.querySelector('[data-float-panel]')).not.toBeNull()

    // User enables transparency in the main window; next poll restores.
    mocks.systemTransparencyEnabled.mockResolvedValue(true)
    fireEvent(window, new Event('focus'))
    await waitFor(() =>
      expect(document.documentElement.dataset.transparency).toBeUndefined(),
    )
  })

  it('minimises from the header button and still hides from the close button', async () => {
    render(<FloatPage />)
    await waitFor(() =>
      expect(screen.getByText(/No commands picked yet/)).toBeInTheDocument(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Minimise' }))
    await waitFor(() => expect(mocks.minimise).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() =>
      expect(mocks.hideFloatWindow).toHaveBeenCalledTimes(1),
    )
  })

  it('shows shortened serial labels sorted by serial, categories keep tick order', async () => {
    mocks.getBatTabs.mockResolvedValue([
      {
        id: 't1',
        name: 'CPD2691脚本',
        groups: [
          {
            name: '序号',
            serial: true,
            entries: [
              { name: '002_CPD2691_IL97712A_1nit亮度', displayName: '002_1nit亮度', serial: 2, path: '/a/002.bat', commandCount: 1 },
              { name: '001_CPD2691_IL97712A_0.75nit亮度', displayName: '001_0.75nit亮度', serial: 1, path: '/a/001.bat', commandCount: 1 },
            ],
          },
          {
            name: 'OD',
            entries: [
              { name: 'OD ON', displayName: 'OD ON', serial: 0, path: '/a/od.bat', commandCount: 1 },
            ],
          },
        ],
      },
    ])
    // Ticked category-first and serials out of order on purpose.
    mocks.getFloatSelection.mockResolvedValue({
      tabId: 't1',
      paths: ['/a/od.bat', '/a/002.bat', '/a/001.bat'],
    })
    render(<FloatPage />)

    const first = await screen.findByRole('button', { name: '001_0.75nit亮度' })
    expect(first).toHaveAttribute('title', '001_CPD2691_IL97712A_0.75nit亮度')
    const labels = screen
      .getAllByRole('button')
      .map((b) => b.textContent)
      .filter((text) => text && (text.includes('nit') || text.includes('OD')))
    expect(labels).toEqual(['001_0.75nit亮度', '002_1nit亮度', 'OD ON'])
  })
})
