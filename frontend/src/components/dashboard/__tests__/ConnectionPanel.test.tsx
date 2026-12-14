import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ConnectionPanel } from '../ConnectionPanel'
import { useDeviceStore } from '@/stores/useDeviceStore'

const mocks = vi.hoisted(() => ({
  connectWireless: vi.fn().mockResolvedValue('ok'),
  connectWirelessAutoPort: vi.fn().mockResolvedValue({ message: 'ok', address: '192.168.1.100:10000', port: 10000 }),
  backToUSBWireless: vi.fn().mockResolvedValue('ok'),
  getDeviceWlanIP: vi.fn().mockResolvedValue('192.168.1.100'),
  disconnectWireless: vi.fn().mockResolvedValue('ok'),
  enableWirelessTCPIP: vi.fn().mockResolvedValue('ok'),
  getWirelessHistory: vi.fn().mockResolvedValue([]),
  saveWirelessHistory: vi.fn().mockResolvedValue(undefined),
  getAutoInstallSettings: vi.fn().mockResolvedValue({ enabled: false, apk_path: '' }),
}))

vi.mock('@/services/deviceService', () => ({
  connectWireless: mocks.connectWireless,
  connectWirelessAutoPort: mocks.connectWirelessAutoPort,
  backToUSBWireless: mocks.backToUSBWireless,
  getDeviceWlanIP: mocks.getDeviceWlanIP,
  disconnectWireless: mocks.disconnectWireless,
  enableWirelessTCPIP: mocks.enableWirelessTCPIP,
  getWirelessHistory: mocks.getWirelessHistory,
  saveWirelessHistory: mocks.saveWirelessHistory,
  getAutoInstallSettings: mocks.getAutoInstallSettings,
}))

vi.mock('@/services/packageService', () => ({
  installPackageToSerial: vi.fn().mockResolvedValue('ok'),
}))

describe('ConnectionPanel (v3.5.0 one-click flow)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useDeviceStore.getState().reset()
    mocks.getDeviceWlanIP.mockResolvedValue('192.168.1.100')
    mocks.getWirelessHistory.mockResolvedValue([])
  })

  afterEach(() => {
    useDeviceStore.getState().reset()
  })

  it('detects the phone IP from USB and connects with the derived auto port', async () => {
    useDeviceStore.setState({
      devices: [{ serial: 'ABC', state: 'device', mode: 'adb' }],
      activeSerial: 'ABC',
    })
    render(<ConnectionPanel />)

    // No IP box anymore: the status line shows the detected address.
    await waitFor(() =>
      expect(screen.getByText(/Phone detected: 192\.168\.1\.100/)).toBeInTheDocument(),
    )
    expect(screen.getByText(/this IP → 10000/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Device IP/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Name/i)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Connect' }))
    await waitFor(() =>
      expect(mocks.connectWirelessAutoPort).toHaveBeenCalledWith('192.168.1.100', 'ABC'),
    )
    await waitFor(() =>
      expect(mocks.saveWirelessHistory).toHaveBeenCalledWith([
        { address: '192.168.1.100:10000', name: '192.168.1.100:10000' },
      ]),
    )
  })

  it('loads a saved device into the connector and keeps its name', async () => {
    mocks.getWirelessHistory.mockResolvedValue([
      { address: '192.168.1.5:5555', name: 'Pixel' },
    ])
    render(<ConnectionPanel />)
    const select = await screen.findByLabelText('Saved devices')
    fireEvent.change(select, { target: { value: '192.168.1.5:5555' } })

    // The address is shown read-only; the IP is taken from the saved device.
    await waitFor(() =>
      expect(screen.getByText(/Phone detected: 192\.168\.1\.5/)).toBeInTheDocument(),
    )
    // One-click mode shows the derived port (9900 + last octet).
    expect(screen.getByText('192.168.1.5:9905')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Manual' }))
    expect(screen.getByLabelText('Port')).toHaveValue('5555')
    // Manual mode shows the saved port.
    expect(screen.getByText('192.168.1.5:5555')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Connect IP' }))
    await waitFor(() =>
      expect(mocks.connectWireless).toHaveBeenCalledWith('192.168.1.5:5555'),
    )
    await waitFor(() =>
      expect(mocks.saveWirelessHistory).toHaveBeenCalledWith([
        { address: '192.168.1.5:5555', name: 'Pixel' },
      ]),
    )
  })

  it('disconnect also switches the phone back to USB', async () => {
    useDeviceStore.setState({
      devices: [{ serial: '192.168.1.100:10000', state: 'device', mode: 'adb' }],
      activeSerial: '192.168.1.100:10000',
    })
    render(<ConnectionPanel />)
    await waitFor(() =>
      expect(screen.getByText(/Connected wirelessly: 192\.168\.1\.100:10000/)).toBeInTheDocument(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))
    await waitFor(() =>
      expect(mocks.disconnectWireless).toHaveBeenCalledWith('192.168.1.100:10000'),
    )
    await waitFor(() =>
      expect(mocks.backToUSBWireless).toHaveBeenCalledWith('192.168.1.100:10000'),
    )
  })

  it('shows the no-USB hint when nothing is attached', () => {
    render(<ConnectionPanel />)
    expect(screen.getByText(/Connect the phone by USB first/)).toBeInTheDocument()
    // The glass action button renders a disabled state as the native
    // disabled attribute (Astryx Button used aria-disabled instead).
    expect(screen.getByRole('button', { name: 'Connect' })).toBeDisabled()
  })
})
