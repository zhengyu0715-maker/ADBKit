import {
  GetBatTabs,
  AddBatTab,
  RenameBatTab,
  DeleteBatTab,
  RunBatFile,
} from '../../bindings/ADBKit/internal/app/app'
import type { BatRunResult, BatTabView } from '@/lib/types'

export async function getBatTabs(): Promise<BatTabView[]> {
  const raw = await GetBatTabs()
  if (!Array.isArray(raw)) return []
  return (raw as unknown as BatTabView[]).map((tab) => ({
    ...tab,
    groups: (tab.groups ?? []).map((group) => ({
      ...group,
      entries: group.entries ?? [],
    })),
  }))
}

export async function addBatTab(files: string[]): Promise<BatTabView> {
  const raw = await AddBatTab(files)
  const tab = raw as unknown as BatTabView
  return {
    ...tab,
    groups: (tab.groups ?? []).map((group) => ({
      ...group,
      entries: group.entries ?? [],
    })),
  }
}

export async function renameBatTab(id: string, name: string): Promise<void> {
  await RenameBatTab(id, name)
}

export async function deleteBatTab(id: string): Promise<void> {
  await DeleteBatTab(id)
}

export async function runBatFile(
  serial: string,
  path: string,
): Promise<BatRunResult> {
  const raw = await RunBatFile(serial, path)
  return raw as unknown as BatRunResult
}
