import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { CustomCommandsCard } from '../CustomCommandsCard'
import { useDeviceStore } from '@/stores/useDeviceStore'

const tab = {
  id: 'tab-1',
  name: 'X200 Ultra',
  groups: [
    {
      name: 'nit',
      entries: [
        { name: '1nit', path: 'C:/bat/1nit.bat', commandCount: 1 },
        { name: '2000nit HBM', path: 'C:/bat/2000nit HBM.bat', commandCount: 1 },
      ],
    },
    {
      name: 'OD',
      entries: [{ name: 'OD ON', path: 'C:/bat/OD ON.bat', commandCount: 1 }],
    },
  ],
}

const mocks = vi.hoisted(() => ({
  getBatTabs: vi.fn(),
  addBatTab: vi.fn(),
  renameBatTab: vi.fn().mockResolvedValue(undefined),
  deleteBatTab: vi.fn().mockResolvedValue(undefined),
  runBatFile: vi.fn().mockResolvedValue({ success: true, results: [] }),
  selectBatFiles: vi.fn(),
}))

vi.mock('@/services/customCmdService', () => ({
  getBatTabs: mocks.getBatTabs,
  addBatTab: mocks.addBatTab,
  renameBatTab: mocks.renameBatTab,
  deleteBatTab: mocks.deleteBatTab,
  runBatFile: mocks.runBatFile,
}))

vi.mock('@/services/floatWindowService', () => ({
  getFloatSelection: vi.fn().mockResolvedValue({ tabId: '', paths: [] }),
  setFloatSelection: vi.fn().mockResolvedValue(undefined),
  showFloatWindow: vi.fn().mockResolvedValue(undefined),
  hideFloatWindow: vi.fn().mockResolvedValue(undefined),
  isFloatWindowVisible: vi.fn().mockResolvedValue(false),
  onFloatWindowShown: vi.fn().mockReturnValue(() => {}),
  onFloatWindowHidden: vi.fn().mockReturnValue(() => {}),
}))

vi.mock('@/services/fileService', () => ({
  selectBatFiles: mocks.selectBatFiles,
}))

describe('CustomCommandsCard without a device', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useDeviceStore.getState().reset()
    mocks.getBatTabs.mockResolvedValue([tab])
    mocks.selectBatFiles.mockResolvedValue(['C:/bat/120hz.bat'])
    mocks.addBatTab.mockResolvedValue({
      id: 'tab-2',
      name: 'Imported',
      groups: [{ name: 'hz', entries: [{ name: '120hz', path: 'C:/bat/120hz.bat', commandCount: 1 }] }],
    })
  })

  afterEach(() => {
    useDeviceStore.getState().reset()
  })

  it('renders tabs and columns, import/rename/delete/pick usable, run disabled', async () => {
    render(<CustomCommandsCard />)
    expect(await screen.findByRole('button', { name: '1nit' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '2000nit HBM' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'OD ON' })).toBeDisabled()
    expect(screen.getByText('nit')).toBeInTheDocument()
    expect(screen.getByText('OD')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import .bat files' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Rename tab' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Delete tab' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Pick commands' })).toBeEnabled()
    expect(screen.getByText(/No device connected/)).toBeInTheDocument()
  })

  it('imports a new tab with no device connected', async () => {
    render(<CustomCommandsCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Import .bat files' }))
    await waitFor(() => expect(mocks.addBatTab).toHaveBeenCalledWith(['C:/bat/120hz.bat']))
    expect(await screen.findByRole('button', { name: '120hz' })).toBeDisabled()
  })

  it('renames and deletes tabs with no device connected', async () => {
    render(<CustomCommandsCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Rename tab' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mocks.renameBatTab).toHaveBeenCalledWith('tab-1', 'X200 Ultra'))
    fireEvent.click(screen.getByRole('button', { name: 'Delete tab' }))
    await waitFor(() => expect(mocks.deleteBatTab).toHaveBeenCalledWith('tab-1'))
  })

  it('runs against the active device once one is connected', async () => {
    useDeviceStore.setState({ activeSerial: 'ABC' })
    render(<CustomCommandsCard />)
    const button = await screen.findByRole('button', { name: '1nit' })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(mocks.runBatFile).toHaveBeenCalledWith('ABC', 'C:/bat/1nit.bat'))
  })

  it('renders the serial zone with shortened labels and full-name titles', async () => {
    mocks.getBatTabs.mockResolvedValue([
      {
        id: 'tab-serial',
        name: 'CPD2691脚本',
        groups: [
          {
            name: '序号',
            serial: true,
            entries: [
              {
                name: '001_CPD2691_IL97712A_0.75nit亮度',
                displayName: '001_0.75nit亮度',
                serial: 1,
                path: 'C:/bat/001.bat',
                commandCount: 1,
              },
            ],
          },
        ],
      },
    ])
    render(<CustomCommandsCard />)
    const button = await screen.findByRole('button', { name: '001_0.75nit亮度' })
    expect(button).toHaveAttribute('title', '001_CPD2691_IL97712A_0.75nit亮度')
    expect(screen.getByText('序号')).toBeInTheDocument()
    // Flush the floating-window selection effect before unmount.
    await act(async () => {})
  })
})
