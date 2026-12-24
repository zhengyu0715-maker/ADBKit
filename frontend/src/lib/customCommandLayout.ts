import type { BatEntry, BatGroup } from '@/lib/types'

// Column layout for the custom-commands card: one column per category
// (nit / OD / hz / ...), buttons stacked vertically inside it. A
// category much taller than the average column splits into extra
// columns so the card stays balanced instead of one column running
// far below the rest.
//
// Category split rule (count = entries in the category, average =
// total category entries / category count; the serial zone does not
// count towards the average):
//   count <= 8                     -> 1 column (never split small groups)
//   count > 2.5 * average          -> 3 columns
//   count > 1.5 * average          -> 2 columns
//   otherwise                      -> 1 column
// Entries keep their (ascending) order down the first column and
// continue at the top of the next, so smaller values sit left/top
// and larger ones right/bottom.
//
// The serial zone (serial-numbered files, uncategorised) chunks into
// columns of at most SERIAL_COLUMN_SIZE entries instead: 36 files
// become 5 columns of 8+8+8+8+4, serials ascending left to right.
export const SERIAL_COLUMN_SIZE = 8

export interface CommandColumnGroup {
  name: string
  serial: boolean
  columns: BatEntry[][]
}

export function columnCountForGroup(count: number, average: number): number {
  if (count <= 8 || average <= 0) return 1
  if (count > average * 2.5) return 3
  if (count > average * 1.5) return 2
  return 1
}

export function layoutCommandGroups(groups: BatGroup[]): CommandColumnGroup[] {
  const nonEmpty = groups.filter((group) => group.entries.length > 0)
  if (nonEmpty.length === 0) return []
  const categories = nonEmpty.filter((group) => !group.serial)
  const categoryTotal = categories.reduce((sum, group) => sum + group.entries.length, 0)
  const average = categories.length > 0 ? categoryTotal / categories.length : 0
  return nonEmpty.map((group) => {
    if (group.serial) {
      const columns: BatEntry[][] = []
      for (let i = 0; i < group.entries.length; i += SERIAL_COLUMN_SIZE) {
        columns.push(group.entries.slice(i, i + SERIAL_COLUMN_SIZE))
      }
      return { name: group.name, serial: true, columns }
    }
    const columnCount = columnCountForGroup(group.entries.length, average)
    const perColumn = Math.ceil(group.entries.length / columnCount)
    const columns: BatEntry[][] = []
    for (let i = 0; i < columnCount; i++) {
      columns.push(group.entries.slice(i * perColumn, (i + 1) * perColumn))
    }
    return { name: group.name, serial: false, columns }
  })
}
