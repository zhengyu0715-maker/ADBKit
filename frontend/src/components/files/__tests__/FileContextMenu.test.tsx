import { renderRoute } from '@/test-utils'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FileRow } from '../FileRow'
import { FileActions } from '../FileActions'
import type { FileEntry } from '@/lib/types'

// jsdom has no scrollIntoView; @ui-sdk's menu calls it when it highlights
// an item, which throws uncaught in the popup focus pass.
if (typeof Element.prototype.scrollIntoView !== 'function') {
  Element.prototype.scrollIntoView = function () {}
}

// The context menu must list exactly the row's existing actions: the same
// items, in the same order, as the row's ⋮ menu (FileActions). No new
// actions, none dropped, and directory-only actions only on directories.
const dirFile: FileEntry = {
  name: 'Photos',
  path: '/sdcard/Photos',
  type: 'directory',
  size: 0,
  sizeHuman: '—',
  permissions: 'drwxrwx--x',
  modifiedAt: '2026-01-01 00:00',
  isHidden: false,
}

const plainFile: FileEntry = {
  name: 'photo.jpg',
  path: '/sdcard/photo.jpg',
  type: 'file',
  size: 12,
  sizeHuman: '12 B',
  permissions: '-rw-rw----',
  modifiedAt: '2026-01-01 00:00',
  isHidden: false,
}

function createHandlers() {
  return {
    onSelect: vi.fn(),
    onOpen: vi.fn(),
    onPull: vi.fn(),
    onPush: vi.fn(),
    onPushFolder: vi.fn(),
    onMove: vi.fn(),
    onRename: vi.fn(),
    onDelete: vi.fn(),
    onGetSize: vi.fn(),
  }
}

function renderRow(file: FileEntry, handlers = createHandlers(), isBusy = false) {
  renderRoute(
    <FileRow file={file} isSelected={false} isBusy={isBusy} {...handlers} />,
  )
  return handlers
}

async function openContextMenu(fileName: string) {
  // The row's name is a <p>; the open menu's header label repeats the same
  // text, so pin the row's copy.
  fireEvent.contextMenu(screen.getByText(fileName, { selector: 'p' }))
  return waitFor(() => {
    expect(screen.getAllByRole('menuitem').length).toBeGreaterThan(0)
  })
}

function menuItemNames() {
  return screen.getAllByRole('menuitem').map((el) => el.textContent?.trim())
}

describe('FileRow context menu', () => {
  it('shows the directory actions on a directory row', async () => {
    renderRow(dirFile)
    await openContextMenu('Photos')
    expect(menuItemNames()).toEqual([
      'Open',
      'Export to PC',
      'Import files here',
      'Import folder here',
      'Get sizedu',
      'Copy full path',
      'Move to…',
      'Rename',
      'Deletepermanent',
    ])
  })

  it('shows only the file actions on a file row', async () => {
    renderRow(plainFile)
    await openContextMenu('photo.jpg')
    expect(menuItemNames()).toEqual([
      'Export to PC',
      'Copy full path',
      'Move to…',
      'Rename',
      'Deletepermanent',
    ])
  })

  it('matches the ⋮ menu item for item, for directories and files', async () => {
    for (const file of [dirFile, plainFile]) {
      const handlers = createHandlers()
      const dropdown = renderRoute(<FileActions file={file} isBusy={false} {...handlers} />)
      fireEvent.click(screen.getByRole('button', { name: `Actions for ${file.name}` }))
      await waitFor(() => {
        expect(screen.getAllByRole('menuitem').length).toBeGreaterThan(0)
      })
      const dropdownItems = menuItemNames()
      // Unmount the dropdown render before opening the context menu.
      dropdown.unmount()
      const row = renderRoute(
        <FileRow file={file} isSelected={false} isBusy={false} {...createHandlers()} />,
      )
      await openContextMenu(file.name)
      expect(menuItemNames()).toEqual(dropdownItems)
      row.unmount()
    }
  })

  it('runs the row’s existing handlers from the menu', async () => {
    const handlers = renderRow(dirFile)
    await openContextMenu('Photos')
    fireEvent.click(screen.getByRole('menuitem', { name: /Rename/ }))
    expect(handlers.onRename).toHaveBeenCalledWith(dirFile)
    await openContextMenu('Photos')
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }))
    expect(handlers.onDelete).toHaveBeenCalledWith(dirFile)
    await openContextMenu('Photos')
    fireEvent.click(screen.getByRole('menuitem', { name: /Get size/ }))
    expect(handlers.onGetSize).toHaveBeenCalledWith(dirFile)
  })

  it('opens no menu on a busy row', async () => {
    renderRow(plainFile, createHandlers(), true)
    fireEvent.contextMenu(screen.getByText('photo.jpg'))
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(screen.queryAllByRole('menuitem')).toHaveLength(0)
  })
})
