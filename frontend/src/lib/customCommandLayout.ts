import type { BatEntry, BatGroup } from '@/lib/types'

// Column layout for the custom-commands card: one column per category
// (nit / OD / hz / ...), buttons stacked vertically inside it. A
// category much taller than the average column splits into extra
// columns so the card stays balanced instead of one column running
// far below the rest.
//
// Split rule (count = entries in the category, average = total
// entries / category count):
//   count <= 8                     -> 1 column (never split small groups)
//   count > 2.5 * average          -> 3 columns
//   count > 1.5 * average          -> 2 columns
//   otherwise                      -> 1 column
// Entries keep their (ascending) order down the first column and
// continue at the top of the next, so smaller values sit left/top
// and larger ones right/bottom.
export interface CommandColumnGroup {
  name: string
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
  const total = nonEmpty.reduce((sum, group) => sum + group.entries.length, 0)
  const average = total / nonEmpty.length
  return nonEmpty.map((group) => {
    const columnCount = columnCountForGroup(group.entries.length, average)
    const perColumn = Math.ceil(group.entries.length / columnCount)
    const columns: BatEntry[][] = []
    for (let i = 0; i < columnCount; i++) {
      columns.push(group.entries.slice(i * perColumn, (i + 1) * perColumn))
    }
    return { name: group.name, columns }
  })
}
