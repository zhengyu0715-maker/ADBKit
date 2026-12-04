import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConnectionPanel } from '../ConnectionPanel'

const mocks = vi.hoisted(() => ({
  connectWireless: vi.fn().mockResolvedValue('connected'),
  connectWirelessAutoPort: vi.fn().mockResolvedValue({
    address: '192.168.1.100:10000',
    port: 10000,
    attempts: 1,
    message: 'Connected to 192.168.1.100:10000',
  }),
  backToUSBWireless: vi.fn().mockResolvedValue('back to usb'),
  getDeviceWlanIP: vi.fn().mockRejectedValue(new Error('no wlan ip')),
  disconnectWireless: vi.fn().mockResolvedValue('disconnected'),
  enableWirelessTCPIP: vi.fn().mockResolvedValue('tcpip'),
  getWirelessHistory: vi.fn().mockResolvedValue([]),
  saveWirelessHistory: vi.fn().mockResolvedValue(undefined),
  getAutoInstallSettings: vi
    .fn()
    .mockResolvedValue({ enabled: false, apk_path: 'E:\\ShowPattern\\app.apk' }),
  saveAutoInstallSettings: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/services/deviceService', () => mocks)

vi.mock('@/services/packageService', () => ({
  installPackageToSerial: vi.fn().mockResolvedValue('Success'),
}))

describe('ConnectionPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getWirelessHistory.mockResolvedValue([])
    mocks.saveWirelessHistory.mockResolvedValue(undefined)
    mocks.getAutoInstallSettings.mockResolvedValue({
      enabled: false,
      apk_path: 'E:\\ShowPattern\\app.apk',
    })
    mocks.saveAutoInstallSettings.mockResolvedValue(undefined)
    mocks.getDeviceWlanIP.mockRejectedValue(new Error('no wlan ip'))
  })

  it('loads a saved device into the connector fields', async () => {
    mocks.getWirelessHistory.mockResolvedValueOnce([
      { address: '192.168.1.5:5555', name: 'Pixel' },
    ])
    render(<ConnectionPanel />)

    const history = await screen.findByRole('combobox', { name: 'Saved devices' })
    fireEvent.change(history, { target: { value: '192.168.1.5:5555' } })
    // The Port box only exists in manual mode (one-click is the default).
    fireEvent.click(screen.getByRole('radio', { name: 'Manual' }))

    expect(screen.getByPlaceholderText('Device IP (e.g. 192.168.1.5)')).toHaveValue('192.168.1.5')
    expect(screen.getByPlaceholderText('5555')).toHaveValue('5555')
    expect(screen.getByPlaceholderText('Device name (optional)')).toHaveValue('Pixel')
  })

  it('saves a named device after a successful connection', async () => {
    render(<ConnectionPanel />)
    // Fixed-port connect lives in manual mode (one-click is the default).
    fireEvent.click(screen.getByRole('radio', { name: 'Manual' }))
    fireEvent.change(screen.getByPlaceholderText('Device IP (e.g. 192.168.1.5)'), {
      target: { value: '192.168.1.5' },
    })
    fireEvent.change(screen.getByPlaceholderText('Device name (optional)'), {
      target: { value: 'Pixel' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Connect IP' }))

    await waitFor(() => {
      expect(mocks.saveWirelessHistory).toHaveBeenCalledWith([
        { address: '192.168.1.5:5555', name: 'Pixel' },
      ])
    })
  })

  it('computes the auto port from the IP last octet', async () => {
    render(<ConnectionPanel />)
    // One-click is the default mode on open.
    expect(screen.getByRole('radio', { name: 'One-click' })).toBeChecked()
    fireEvent.change(screen.getByPlaceholderText('Device IP (e.g. 192.168.1.5)'), {
      target: { value: '192.168.1.100' },
    })

    // One-click mode hides the Port box; the hint shows the derived port.
    expect(screen.queryByPlaceholderText('5555')).not.toBeInTheDocument()
    expect(screen.getByText(/this IP → 10000/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Connect' }))
    await waitFor(() => {
      expect(mocks.connectWirelessAutoPort).toHaveBeenCalledWith('192.168.1.100', '')
    })
    await waitFor(() => {
      expect(mocks.saveWirelessHistory).toHaveBeenCalledWith([
        { address: '192.168.1.100:10000', name: '192.168.1.100:10000' },
      ])
    })
  })
})
