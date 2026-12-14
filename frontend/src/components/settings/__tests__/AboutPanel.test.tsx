import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AboutPanel } from '../AboutPanel'
import { checkForUpdate, downloadAndInstallUpdate } from '@/services/updateService'

vi.mock('@/services/updateService', () => ({
  checkForUpdate: vi.fn(),
  downloadAndInstallUpdate: vi.fn(),
}))

const mockedCheck = vi.mocked(checkForUpdate)
const mockedInstall = vi.mocked(downloadAndInstallUpdate)

function newerInfo() {
  return {
    available: true,
    currentVersion: '2.2.0',
    latestVersion: '3.4',
    releaseNotes: '## Notes\n- faster',
    downloadUrl: 'https://github.com/x/y/releases/download/v3.4/ADBKit-v3.4-Setup.exe',
    assetName: 'ADBKit-v3.4-Setup.exe',
    assetSize: 19097898,
    installSupported: true,
  }
}

describe('AboutPanel update check', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows up to date when the latest release matches', async () => {
    mockedCheck.mockResolvedValue({
      available: false,
      currentVersion: '2.2.0',
      latestVersion: '2.2.0',
      releaseNotes: '',
      downloadUrl: '',
      assetName: '',
      assetSize: 0,
      installSupported: true,
    })
    render(<AboutPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }))
    await waitFor(() =>
      expect(screen.getByText('You are on the latest version')).toBeInTheDocument(),
    )
    expect(mockedCheck).toHaveBeenCalledTimes(1)
  })

  it('shows the new version, its notes and installs on click', async () => {
    mockedCheck.mockResolvedValue(newerInfo())
    mockedInstall.mockResolvedValue(undefined)
    render(<AboutPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }))
    await waitFor(() =>
      expect(screen.getByText('New version v3.4 available')).toBeInTheDocument(),
    )
    expect(screen.getByText('Release notes')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Download and install' }))
    await waitFor(() =>
      expect(mockedInstall).toHaveBeenCalledWith(
        'https://github.com/x/y/releases/download/v3.4/ADBKit-v3.4-Setup.exe',
        19097898,
      ),
    )
    await waitFor(() =>
      expect(
        screen.getByText('Installer started — ADBKit will quit to finish the update'),
      ).toBeInTheDocument(),
    )
  })

  it('shows the failure and keeps the check button for retry', async () => {
    mockedCheck.mockRejectedValue(new Error('GitHub API rate limit reached; try again later'))
    render(<AboutPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }))
    await waitFor(() =>
      expect(screen.getByText(/Update check failed/)).toBeInTheDocument(),
    )
    expect(
      screen.getByRole('button', { name: 'Check for updates' }),
    ).not.toBeDisabled()
  })

  it('shows the Windows-only note instead of install when unsupported', async () => {
    mockedCheck.mockResolvedValue({ ...newerInfo(), installSupported: false })
    render(<AboutPanel />)
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }))
    await waitFor(() =>
      expect(screen.getByText('New version v3.4 available')).toBeInTheDocument(),
    )
    expect(
      screen.getByText('Online update is only available for the Windows installer version'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download and install' })).toBeNull()
  })
})
