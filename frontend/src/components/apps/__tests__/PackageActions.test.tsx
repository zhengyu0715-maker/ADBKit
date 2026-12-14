import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PackageActions } from '../PackageActions'

const props = {
  packageName: 'com.example.app',
  isEnabled: true,
  isBusy: false,
  onPermissions: vi.fn(),
  onDetails: vi.fn(),
  onLaunch: vi.fn(),
  onForceStop: vi.fn(),
  onToggleEnabled: vi.fn(),
  onClearData: vi.fn(),
  onPullApk: vi.fn(),
  onUninstall: vi.fn(),
}

function openMenu() {
  render(<PackageActions {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Actions for com.example.app' }))
}

describe('PackageActions menu', () => {
  it('opens the menu with every action and runs the chosen one', () => {
    openMenu()

    for (const label of ['Permissions', 'Details', 'Launch', 'Force stop', 'Disable', 'Clear data', 'Export APK', 'Uninstall']) {
      expect(screen.getByRole('menuitem', { name: new RegExp(label) })).toBeInTheDocument()
    }

    fireEvent.click(screen.getByRole('menuitem', { name: 'Launch' }))
    expect(props.onLaunch).toHaveBeenCalledWith('com.example.app')
  })

  it('runs the destructive uninstall action', () => {
    openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: /Uninstall/ }))
    expect(props.onUninstall).toHaveBeenCalledWith('com.example.app')
  })

  it('offers Enable for a disabled app', () => {
    render(<PackageActions {...props} isEnabled={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Actions for com.example.app' }))
    expect(screen.getByRole('menuitem', { name: 'Enable' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Enable' }))
    expect(props.onToggleEnabled).toHaveBeenCalledWith('com.example.app')
  })

  it('disables the trigger while busy', () => {
    render(<PackageActions {...props} isBusy />)
    expect(screen.getByRole('button', { name: 'Actions for com.example.app' })).toBeDisabled()
  })
})
