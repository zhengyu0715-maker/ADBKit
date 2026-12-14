import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { DeviceInspector } from '../DeviceInspector'
import { useDeviceStore } from '@/stores/useDeviceStore'
import { toggleScreenPower } from '@/services/deviceService'

const mocks = vi.hoisted(() => ({
  toggleScreenPower: vi.fn().mockResolvedValue('ok'),
  takeDeviceScreenshot: vi.fn().mockResolvedValue('saved'),
  setRefreshRateOverlay: vi.fn().mockResolvedValue('ok'),
  setColorMode: vi.fn().mockResolvedValue('ok'),
  vivoRoot: vi.fn().mockResolvedValue('ok'),
  getDisplayStatus: vi.fn().mockResolvedValue({
    serial: 'ABC',
    refreshRateHz: 120,
    resolution: '1440x3168',
    screenState: 'on',
    colorMode: 'Vivid',
    colorModeValue: 2,
  }),
  getRootStatus: vi.fn().mockResolvedValue({ serial: 'ABC', rooted: false }),
}))

vi.mock('@/services/deviceService', () => ({
  getDevices: vi.fn().mockResolvedValue([]),
  getActiveSerial: vi.fn().mockResolvedValue(''),
  setActiveSerial: vi.fn().mockResolvedValue(undefined),
  getDeviceInfo: vi.fn().mockResolvedValue({}),
  getDeviceMode: vi.fn().mockResolvedValue('unknown'),
  toggleScreenPower: mocks.toggleScreenPower,
  takeDeviceScreenshot: mocks.takeDeviceScreenshot,
  setRefreshRateOverlay: mocks.setRefreshRateOverlay,
  setColorMode: mocks.setColorMode,
  vivoRoot: mocks.vivoRoot,
  getDisplayStatus: mocks.getDisplayStatus,
  getRootStatus: mocks.getRootStatus,
}))

vi.mock('@/services/customCmdService', () => ({
  getBatTabs: vi.fn().mockResolvedValue([]),
  addBatTab: vi.fn().mockResolvedValue({}),
  renameBatTab: vi.fn().mockResolvedValue(undefined),
  deleteBatTab: vi.fn().mockResolvedValue(undefined),
  runBatFile: vi.fn().mockResolvedValue({ success: true, results: [] }),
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
  selectSaveFile: vi.fn().mockResolvedValue(''),
  selectBatFiles: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/services/packageService', () => ({
  installPackageToSerial: vi.fn().mockResolvedValue('ok'),
  selectApkFile: vi.fn().mockResolvedValue(''),
}))

describe('DeviceInspector device actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useDeviceStore.getState().reset()
    useDeviceStore.setState({
      devices: [{ serial: 'ABC', state: 'device', mode: 'adb', model: 'Pixel' }],
      activeSerial: 'ABC',
      deviceInfo: { serial: 'ABC', state: 'device', mode: 'adb', model: 'Pixel' },
      nicknames: {},
    })
  })

  afterEach(() => {
    useDeviceStore.getState().reset()
  })

  it('shows the five device actions as separate buttons, not one joined group', () => {
    render(<DeviceInspector snapshot={null} monitorError={null} onRename={() => {}} />)
    expect(screen.queryByRole('toolbar', { name: 'Device actions' })).not.toBeInTheDocument()
    for (const name of ['Toggle screen', 'Screenshot', 'Refresh overlay', 'Run vivoroot', 'Install APK']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })

  it('keeps each action wired: Power toggles the screen', async () => {
    render(<DeviceInspector snapshot={null} monitorError={null} onRename={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Toggle screen' }))
    await waitFor(() => expect(mocks.toggleScreenPower).toHaveBeenCalledWith('ABC'))
    expect(toggleScreenPower).toHaveBeenCalledWith('ABC')
  })
})
