import {
  GetBatFolder,
  SaveBatFolder,
  ListBatFiles,
  RunBatFile,
} from '../../bindings/ADBKit/internal/app/app'
import type { BatEntry, BatRunResult } from '@/lib/types'

export async function getBatFolder(): Promise<string> {
  return GetBatFolder()
}

export async function saveBatFolder(folder: string): Promise<void> {
  await SaveBatFolder(folder)
}

export async function listBatFiles(folder: string): Promise<BatEntry[]> {
  const raw = await ListBatFiles(folder)
  return Array.isArray(raw) ? (raw as unknown as BatEntry[]) : []
}

export async function runBatFile(
  serial: string,
  path: string,
): Promise<BatRunResult> {
  const raw = await RunBatFile(serial, path)
  return raw as unknown as BatRunResult
}
