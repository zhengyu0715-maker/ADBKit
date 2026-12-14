import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { FloatWindowPicker } from '../FloatWindowPicker'

const tabs = [
  {
    id: 't1',
    name: 'Phone A',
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
  {
    id: 't2',
    name: 'Phone B',
    groups: [
      {
        name: 'Basics',
        entries: [{ name: 'Reboot', path: '/b/reboot.bat', commandCount: 1 }],
      },
    ],
  },
]

describe('FloatWindowPicker', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('picks a tab first, then ticks commands, then saves', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const onClose = vi.fn()
    render(
      <FloatWindowPicker
        open
        onClose={onClose}
        tabs={tabs}
        initial={null}
        onSave={onSave}
      />,
    )

    expect(screen.getByText('Pick a tab')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Phone A/ }))

    expect(screen.getByText('Pick commands')).toBeInTheDocument()
    // Astryx Button renders a disabled state as aria-disabled, not the
    // disabled attribute (this jest-dom version only counts disabled).
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    fireEvent.click(screen.getByLabelText('Reboot'))
    fireEvent.click(screen.getByLabelText('Wipe'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        tabId: 't1',
        paths: ['/a/reboot.bat', '/a/wipe.bat'],
      }),
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('reopening with a saved selection shows that tab and its ticks', () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(
      <FloatWindowPicker
        open
        onClose={() => {}}
        tabs={tabs}
        initial={{ tabId: 't2', paths: ['/b/reboot.bat'] }}
        onSave={onSave}
      />,
    )

    expect(screen.getByText('Pick commands')).toBeInTheDocument()
    // The glass Checkbox renders a <button role="checkbox">, not an input,
    // so its state is aria-checked, not .checked.
    const checkbox = screen.getByLabelText('Reboot')
    expect(checkbox).toHaveAttribute('aria-checked', 'true')
    // Enabled Astryx buttons carry no aria-disabled attribute at all.
    expect(screen.getByRole('button', { name: 'Save' })).not.toHaveAttribute(
      'aria-disabled',
    )
  })

  it('going back to tabs keeps the flow usable', () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(
      <FloatWindowPicker
        open
        onClose={() => {}}
        tabs={tabs}
        initial={null}
        onSave={onSave}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Phone B/ }))
    expect(screen.getByText('Pick commands')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back to tabs' }))
    expect(screen.getByText('Pick a tab')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Phone A/ }))
    expect(screen.getByLabelText('Reboot')).toBeInTheDocument()
  })
})
