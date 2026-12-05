import {
  GetDevices,
  GetActiveSerial,
  SetActiveSerial,
  GetDeviceInfo,
  GetDeviceMode,
  RebootDevice,
  TakeDeviceScreenshot,
  ConnectWireless,
  ConnectWirelessAutoPort,
  BackToUSBWireless,
  GetDeviceWlanIP,
  GetDeviceState,
  EnableWirelessTCPIP,
  DisconnectWireless,
  GetWirelessHistory,
  SaveWirelessHistory,
  GetPerformanceSnapshot,
  GetDisplayStatus,
  SetColorMode,
  SetRefreshRateOverlay,
  ToggleScreenPower,
  VivoRoot,
  GetRootStatus,
  GetAutoInstallSettings,
  SaveAutoInstallSettings,
  GetDeviceNicknames,
  SetDeviceNickname,
  ClearDeviceNickname,
} from '../../bindings/ADBKit/internal/app/app'
import type {
  AutoConnectResult,
  AutoInstallSettings,
  DeviceSummary,
  DeviceInfo,
  DeviceMode,
  DisplayStatus,
  RootStatus,
  PerformanceSnapshot,
  DeviceNicknames,
  WirelessHistoryEntry,
} from '@/lib/types'

export async function getDevices(): Promise<DeviceSummary[]> {
  const raw = await GetDevices()
  return raw as unknown as DeviceSummary[]
}

export async function getActiveSerial(): Promise<string> {
  return GetActiveSerial()
}

export async function setActiveSerial(serial: string): Promise<void> {
  await SetActiveSerial(serial)
}

export async function getDeviceInfo(serial?: string): Promise<DeviceInfo> {
  const raw = await GetDeviceInfo(serial ?? '')
  return raw as unknown as DeviceInfo
}

export async function getDeviceMode(serial?: string): Promise<DeviceMode> {
  const raw = await GetDeviceMode(serial ?? '')
  return raw as unknown as DeviceMode
}

export async function rebootDevice(
  serial?: string,
  mode: string = 'system',
): Promise<string> {
  return RebootDevice(serial ?? '', mode)
}

export async function takeDeviceScreenshot(
  serial: string,
  outputPath: string,
): Promise<string> {
  return TakeDeviceScreenshot(serial, outputPath)
}

export async function connectWireless(address: string): Promise<string> {
  return ConnectWireless(address)
}

export async function connectWirelessAutoPort(
  ip: string,
  serial?: string,
): Promise<AutoConnectResult> {
  const raw = await ConnectWirelessAutoPort(ip, serial ?? '')
  return raw as unknown as AutoConnectResult
}

export async function backToUSBWireless(serial?: string): Promise<string> {
  return BackToUSBWireless(serial ?? '')
}

export async function getDeviceWlanIP(serial?: string): Promise<string> {
  return GetDeviceWlanIP(serial ?? '')
}

export async function getDeviceState(serial: string): Promise<string> {
  return GetDeviceState(serial)
}

export async function getDisplayStatus(serial: string): Promise<DisplayStatus> {
  const raw = await GetDisplayStatus(serial)
  return raw as unknown as DisplayStatus
}

export async function setColorMode(serial: string, mode: string): Promise<string> {
  return SetColorMode(serial, mode)
}

export async function setRefreshRateOverlay(
  serial: string,
  show: boolean,
): Promise<string> {
  return SetRefreshRateOverlay(serial, show)
}

export async function toggleScreenPower(serial: string): Promise<string> {
  return ToggleScreenPower(serial)
}

export async function getAutoInstallSettings(): Promise<AutoInstallSettings> {
  const raw = await GetAutoInstallSettings()
  return raw as unknown as AutoInstallSettings
}

export async function saveAutoInstallSettings(
  settings: AutoInstallSettings,
): Promise<void> {
  await SaveAutoInstallSettings(settings as never)
}

export async function vivoRoot(serial: string): Promise<string> {
  return VivoRoot(serial)
}

export async function getRootStatus(serial: string): Promise<RootStatus> {
  const raw = await GetRootStatus(serial)
  return raw as unknown as RootStatus
}

export async function enableWirelessTCPIP(
  port: string,
  serial?: string,
): Promise<string> {
  return EnableWirelessTCPIP(port, serial ?? '')
}

export async function disconnectWireless(address: string): Promise<string> {
  return DisconnectWireless(address)
}

export async function getWirelessHistory(): Promise<WirelessHistoryEntry[]> {
  const raw = await GetWirelessHistory()
  return Array.isArray(raw) ? (raw as unknown as WirelessHistoryEntry[]) : []
}

export async function saveWirelessHistory(entries: WirelessHistoryEntry[]): Promise<void> {
  await SaveWirelessHistory(entries as never)
}

export async function getPerformanceSnapshot(
  serial?: string,
): Promise<PerformanceSnapshot> {
  const raw = await GetPerformanceSnapshot(serial ?? '')
  return raw as unknown as PerformanceSnapshot
}

export async function getDeviceNicknames(): Promise<DeviceNicknames> {
  const raw = await GetDeviceNicknames()
  return raw as unknown as DeviceNicknames
}

export async function setDeviceNickname(
  serial: string,
  nickname: string,
): Promise<void> {
  await SetDeviceNickname(serial, nickname)
}

export async function clearDeviceNickname(serial: string): Promise<void> {
  await ClearDeviceNickname(serial)
}
