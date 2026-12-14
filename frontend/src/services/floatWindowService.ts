import { Events } from '@wailsio/runtime'
import {
  GetFloatSelection,
  SetFloatSelection,
  ShowFloatWindow,
  HideFloatWindow,
  IsFloatWindowVisible,
} from '../../bindings/ADBKit/internal/app/app'

// Event names must match internal/app/app_float.go.
export const FLOAT_WINDOW_SHOWN_EVENT = 'float-window-shown'
export const FLOAT_WINDOW_HIDDEN_EVENT = 'float-window-hidden'

export interface FloatSelectionView {
  tabId: string
  paths: string[]
}

export async function getFloatSelection(): Promise<FloatSelectionView> {
  const raw = await GetFloatSelection()
  return { tabId: raw?.tab_id ?? '', paths: [...(raw?.paths ?? [])] }
}

export async function setFloatSelection(tabId: string, paths: string[]): Promise<void> {
  await SetFloatSelection(tabId, paths)
}

export async function showFloatWindow(): Promise<void> {
  await ShowFloatWindow()
}

export async function hideFloatWindow(): Promise<void> {
  await HideFloatWindow()
}

export async function isFloatWindowVisible(): Promise<boolean> {
  return IsFloatWindowVisible()
}

export function onFloatWindowShown(callback: () => void): () => void {
  return Events.On(FLOAT_WINDOW_SHOWN_EVENT, () => callback())
}

export function onFloatWindowHidden(callback: () => void): () => void {
  return Events.On(FLOAT_WINDOW_HIDDEN_EVENT, () => callback())
}
