import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuditLogsPanel } from '../AuditLogsPanel'

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 48,
    measure: () => {},
    measureElement: () => {},
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        start: index * 48,
        size: 48,
      })),
  }),
}))

const setAuditLogFilters = vi.fn()

vi.mock('@/hooks/useAuditLogs', () => ({
  useAuditLogs: () => ({
    auditLogs: [],
    filteredLogs: [],
    auditLogLimit: 100,
    auditLogFilters: {
      levels: ['info', 'warning', 'error', 'debug', 'success'],
      operation: '',
      text: '',
      outcome: 'all',
      sort: 'newest',
    },
    selectedAuditLogId: null,
    selectedEntry: null,
    loadingAuditLogs: false,
    clearingAuditLogs: false,
    error: null,
    availableOperations: [],
    setAuditLogFilters,
    setSelectedAuditLogId: vi.fn(),
    loadAuditLogs: vi.fn(),
    clearLogs: vi.fn(),
    exportLogs: vi.fn(),
    importLogs: vi.fn(),
    changeLimit: vi.fn(),
  }),
}))

describe('AuditLogsPanel sort tabs', () => {
  it('renders the sort control as a radiogroup with Newest selected', () => {
    render(<AuditLogsPanel />)
    const group = screen.getByRole('radiogroup', { name: 'Sort order' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Newest' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Oldest' })).not.toBeChecked()
  })

  it('switching to Oldest updates the sort filter', () => {
    render(<AuditLogsPanel />)
    fireEvent.click(screen.getByRole('radio', { name: 'Oldest' }))
    expect(setAuditLogFilters).toHaveBeenCalledWith({ sort: 'oldest' })
  })
})
