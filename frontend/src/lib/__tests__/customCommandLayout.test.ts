import { describe, expect, it } from 'vitest'
import { columnCountForGroup, layoutCommandGroups } from '../customCommandLayout'
import type { BatGroup } from '@/lib/types'

function group(name: string, count: number): BatGroup {
  return {
    name,
    entries: Array.from({ length: count }, (_, i) => ({
      name: `${name}-${i + 1}`,
      path: `C:/bat/${name}-${i + 1}.bat`,
      commandCount: 1,
    })),
  }
}

describe('columnCountForGroup split thresholds', () => {
  it('never splits a group of 8 or fewer, however small the average', () => {
    expect(columnCountForGroup(8, 2)).toBe(1)
    expect(columnCountForGroup(1, 1)).toBe(1)
  })

  it('keeps one column at or below 1.5x the average', () => {
    expect(columnCountForGroup(15, 10)).toBe(1)
    expect(columnCountForGroup(9, 10)).toBe(1)
  })

  it('splits into two columns above 1.5x the average (and > 8)', () => {
    expect(columnCountForGroup(16, 10)).toBe(2)
    expect(columnCountForGroup(25, 10)).toBe(2)
    expect(columnCountForGroup(9, 5)).toBe(2)
  })

  it('splits into three columns above 2.5x the average', () => {
    expect(columnCountForGroup(26, 10)).toBe(3)
    expect(columnCountForGroup(40, 10)).toBe(3)
  })
})

describe('layoutCommandGroups', () => {
  it('gives each category its own column when sizes are balanced', () => {
    const layout = layoutCommandGroups([group('nit', 6), group('OD', 2), group('hz', 4)])
    expect(layout.map((g) => g.name)).toEqual(['nit', 'OD', 'hz'])
    expect(layout.every((g) => g.columns.length === 1)).toBe(true)
  })

  it('splits a dominant category left-small right-large, heights even', () => {
    // total 24 over 3 groups -> average 8; nit 18 > 1.5*8=12 -> 2 columns.
    const layout = layoutCommandGroups([group('nit', 18), group('OD', 3), group('hz', 3)])
    const nit = layout[0]
    expect(nit.columns).toHaveLength(2)
    expect(nit.columns.map((c) => c.length)).toEqual([9, 9])
    expect(nit.columns[0][0].name).toBe('nit-1')
    expect(nit.columns[0].at(-1)?.name).toBe('nit-9')
    expect(nit.columns[1][0].name).toBe('nit-10')
    expect(nit.columns[1].at(-1)?.name).toBe('nit-18')
  })

  it('splits into three columns past 2.5x the average', () => {
    // total 36 over 3 groups -> average 12; nit 30 > 2.5*12=30? no,
    // equal stays two; use 33: total 39, average 13, 33 > 32.5 -> three.
    const layout = layoutCommandGroups([group('nit', 33), group('OD', 3), group('hz', 3)])
    expect(layout[0].columns).toHaveLength(3)
    expect(layout[0].columns.map((c) => c.length)).toEqual([11, 11, 11])
    expect(layout[0].columns[2][0].name).toBe('nit-23')
  })

  it('drops empty groups and handles no groups', () => {
    expect(layoutCommandGroups([])).toEqual([])
    expect(layoutCommandGroups([group('nit', 0)])).toEqual([])
  })
})

describe('layoutCommandGroups serial zone', () => {
  function serialGroup(count: number): BatGroup {
    return {
      name: '序号',
      serial: true,
      entries: Array.from({ length: count }, (_, i) => ({
        name: `${String(i + 1).padStart(3, '0')}_CPD2691_IL97712A_${i + 1}nit亮度`,
        displayName: `${String(i + 1).padStart(3, '0')}_${i + 1}nit亮度`,
        serial: i + 1,
        path: `C:/bat/${i + 1}.bat`,
        commandCount: 1,
      })),
    }
  }

  it('chunks 36 serial files into columns of at most 8 (8+8+8+8+4)', () => {
    const layout = layoutCommandGroups([serialGroup(36)])
    expect(layout).toHaveLength(1)
    expect(layout[0].serial).toBe(true)
    expect(layout[0].columns.map((c) => c.length)).toEqual([8, 8, 8, 8, 4])
    expect(layout[0].columns[0][0].serial).toBe(1)
    expect(layout[0].columns[0].at(-1)?.serial).toBe(8)
    expect(layout[0].columns[1][0].serial).toBe(9)
    expect(layout[0].columns[4].at(-1)?.serial).toBe(36)
  })

  it('keeps a small serial zone in one column', () => {
    const layout = layoutCommandGroups([serialGroup(5)])
    expect(layout[0].columns.map((c) => c.length)).toEqual([5])
  })

  it('does not let the serial zone inflate the category average', () => {
    // Categories: nit 18, OD 3, hz 3 -> average 8, nit splits in two,
    // exactly as without the 36-file serial zone beside them.
    const layout = layoutCommandGroups([
      serialGroup(36),
      group('nit', 18),
      group('OD', 3),
      group('hz', 3),
    ])
    expect(layout.map((g) => g.name)).toEqual(['序号', 'nit', 'OD', 'hz'])
    expect(layout[0].columns).toHaveLength(5)
    expect(layout[1].columns.map((c) => c.length)).toEqual([9, 9])
    expect(layout[2].columns).toHaveLength(1)
    expect(layout[3].columns).toHaveLength(1)
  })
})
