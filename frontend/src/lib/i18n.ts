import { create } from 'zustand'

// Lightweight i18n: dictionaries organized by UI area, a render-only
// zustand store for the active language, and dot-path lookups with
// {placeholder} interpolation. The persisted value lives in config.json
// (AppConfig.Language) and is synced in by AppShell/useSettings, exactly
// like the theme. Professional terms (ADB, scrcpy, Root, Logcat,
// Terminal, APK, Shell, Host, Fastboot, Recovery, IP, Port, Hz) stay in
// English in both dictionaries; command output and device data are
// never translated.

export type Language = 'en' | 'zh'

const en = {
  nav: {
    dashboard: 'Dashboard',
    devices: 'Devices',
    files: 'Files',
    terminal: 'Terminal',
    scrcpy: 'Scrcpy',
    settings: 'Settings',
    mainNavigation: 'Main navigation',
    sections: 'Sections',
    noDevice: 'No device',
    selectDevice: 'Select device',
    device: 'Device',
    mode: 'Mode',
    light: 'Light',
    dark: 'Dark',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
  },
  common: {
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving',
    reset: 'Reset',
    confirm: 'Confirm',
    dismiss: 'Dismiss',
    reinstall: 'Reinstall',
    refresh: 'Refresh',
    loading: 'Loading…',
    unknown: 'Unknown',
  },
  dashboard: {
    refreshRate: 'Refresh rate',
    battery: 'Battery',
    charging: 'Charging',
    connection: 'Connection',
    connected: 'Connected',
    wireless: 'Wireless',
    ipAddress: 'IP Address',
    rootStatus: 'Root status',
    rooted: 'Rooted',
    notRooted: 'Not rooted',
    colorMode: 'Color mode',
    rebootDevice: 'Reboot device',
    system: 'System',
    collectingSamples: 'Collecting samples...',
    connectedSince: 'Connected {time}',
    state: 'State: {state}',
    justNow: 'just now',
    minutesAgo: '{m}m ago',
    hoursAgo: '{h}h ago',
    hoursMinutesAgo: '{h}h {m}m ago',
    daysAgo: '{d}d ago',
  },
  devices: {
    display: 'Display',
    refreshRate: 'Refresh rate',
    resolution: 'Resolution',
    screen: 'Screen',
    on: 'On',
    off: 'Off',
    connection: 'Connection',
    root: 'Root',
    rooted: 'Rooted',
    notRooted: 'Not rooted',
    colorMode: 'Color mode',
    natural: 'Natural',
    professional: 'Professional',
    vivid: 'Vivid',
    refresh: 'Refresh',
    rebootSystem: 'Reboot System',
    recovery: 'Recovery',
    rebootFastbootd: 'Reboot Fastbootd',
    screenshot: 'Screenshot',
    refreshOverlay: 'Refresh overlay',
    installApk: 'Install APK',
    customCommands: 'Custom commands',
    importBatFiles: 'Import .bat files',
    renameTab: 'Rename tab',
    deleteTab: 'Delete tab',
    tabName: 'Tab name',
    uptime: 'Uptime',
    noBatFiles: 'No .bat files in this tab.',
    importHint:
      'Import .bat files — each import becomes a tab (one per phone model, for example), and each file becomes a button that dispatches its adb commands to the selected device.',
    toastRebootDone: 'Reboot command executed',
    toastRebootFailed: 'Reboot failed',
    toastScreenshotSaved: 'Screenshot saved',
    toastScreenshotFailed: 'Screenshot failed',
    toastOverlayOn: 'Refresh-rate overlay on',
    toastOverlayOff: 'Refresh-rate overlay off',
    toastOverlayFailed: 'Overlay toggle failed',
    toastColorSwitched: 'Color mode switched',
    toastColorFailed: 'Color mode switch failed',
    toastRootDone: 'adb vivoroot executed',
    toastRootFailed: 'adb vivoroot failed',
    toastApkInstalled: 'APK installed',
    toastApkFailed: 'APK install failed',
    toastImported: 'Commands imported',
    toastImportFailed: 'Import failed',
    toastTabCreated: 'Tab "{name}" created',
    toastRenameFailed: 'Rename failed',
    toastTabDeleted: 'Tab deleted',
    toastDeleteFailed: 'Delete failed',
    toastTabRemoved: '"{name}" removed',
    toastDispatched: '{name} dispatched',
    toastCommandsFinished: '{count} command(s) finished',
    toastFinishedErrors: '{name} finished with errors',
    toastSeeOutput: 'See the output below',
    toastRunFailed: '{name} failed',
  },
  connection: {
    wirelessConnection: 'Wireless connection',
    connectionMode: 'Connection mode',
    oneClick: 'One-click',
    manual: 'Manual',
    deviceIp: 'Device IP',
    deviceIpPlaceholder: 'Device IP (e.g. 192.168.1.5)',
    port: 'Port',
    connect: 'Connect',
    connectIp: 'Connect IP',
    name: 'Name',
    deviceNameOptional: 'Device name (optional)',
    disconnect: 'Disconnect',
    backToUsb: 'Back to USB',
    activateTcpip: 'Activate TCP/IP',
    installApkAfterConnecting: 'Install APK after connecting',
    apkPath: 'APK path',
    apkPathPlaceholder: 'APK path (e.g. E:\\ShowPattern\\app.apk)',
    savedDevices: 'Saved devices',
    autoPortHint:
      'Auto port: 9900 + IP last octet{derived}, retries next 3 ports and enables the listener automatically.',
    autoPortDerived: ' (this IP → {port})',
    tcpipHint:
      'Activate TCP/IP enables the wireless listener on port {port} while connected by cable.',
    apkInstallFailed: 'APK install failed',
    apkInstallFailedHint:
      'If the error says the signatures do not match, uninstall the old version first, then reinstall.',
    installError: 'Install error',
    toastIpRequired: 'IP address is required',
    toastWirelessEnabled: 'Wireless mode enabled',
    toastWirelessEnableFailed: 'Could not enable wireless mode',
    toastApkInstalled: 'APK installed',
    toastCouldNotSaveDevice: 'Could not save device',
    toastConnected: 'Device connected',
    toastConnectionFailed: 'Connection failed',
    toastDisconnected: 'Device disconnected',
    toastDisconnectionFailed: 'Disconnection failed',
    toastBackToUsb: 'Back to USB',
    toastBackToUsbFailed: 'Could not switch back to USB',
  },
  settings: {
    settings: 'Settings',
    preferences: 'Preferences',
    theme: 'Theme',
    themeDesc: 'Interface appearance for every page',
    dark: 'Dark',
    light: 'Light',
    language: 'Language',
    languageDesc: 'Interface language',
    window: 'Window',
    maximized: 'Maximized',
    windowed: 'Windowed',
    fullscreen: 'Fullscreen',
    maximizedDesc: 'Fill the screen',
    windowedDesc: 'Default 1280×800',
    fullscreenDesc: 'No chrome',
    takesEffectNextLaunch: 'takes effect on next launch',
    defaultTerminalMode: 'Default terminal mode',
    defaultTerminalModeDesc: 'Initial mode when opening terminal',
    autoRefreshDevices: 'Auto-refresh devices',
    autoRefreshDevicesDesc: 'Automatically sync connected devices',
    refreshInterval: 'Refresh interval',
    refreshIntervalDesc: 'Sync frequency in seconds',
    refreshIntervalAria: 'Refresh interval in seconds',
    auditLogs: 'Audit logs',
    auditLogsDesc: 'Record operation history for debugging',
  },
}

type Dictionary = typeof en

const zh: Dictionary = {
  nav: {
    dashboard: '总览',
    devices: '设备',
    files: '文件',
    terminal: 'Terminal',
    scrcpy: 'Scrcpy',
    settings: '设置',
    mainNavigation: '主导航',
    sections: '分区',
    noDevice: '无设备',
    selectDevice: '选择设备',
    device: '设备',
    mode: '模式',
    light: '浅色',
    dark: '深色',
    switchToLight: '切换到浅色模式',
    switchToDark: '切换到深色模式',
  },
  common: {
    cancel: '取消',
    save: '保存',
    saving: '保存中',
    reset: '重置',
    confirm: '确认',
    dismiss: '关闭',
    reinstall: '重新安装',
    refresh: '刷新',
    loading: '加载中…',
    unknown: '未知',
  },
  dashboard: {
    refreshRate: '刷新率',
    battery: '电池',
    charging: '充电中',
    connection: '连接',
    connected: '已连接',
    wireless: '无线',
    ipAddress: 'IP 地址',
    rootStatus: 'Root 状态',
    rooted: '已 Root',
    notRooted: '未 Root',
    colorMode: '色彩模式',
    rebootDevice: '重启设备',
    system: '系统',
    collectingSamples: '正在采样…',
    connectedSince: '已连接 {time}',
    state: '状态：{state}',
    justNow: '刚刚',
    minutesAgo: '{m} 分钟前',
    hoursAgo: '{h} 小时前',
    hoursMinutesAgo: '{h} 小时 {m} 分钟前',
    daysAgo: '{d} 天前',
  },
  devices: {
    display: '显示',
    refreshRate: '刷新率',
    resolution: '分辨率',
    screen: '屏幕',
    on: '开',
    off: '关',
    connection: '连接',
    root: 'Root',
    rooted: '已 Root',
    notRooted: '未 Root',
    colorMode: '色彩模式',
    natural: '自然',
    professional: '专业',
    vivid: '艳丽',
    refresh: '刷新',
    rebootSystem: '重启系统',
    recovery: 'Recovery',
    rebootFastbootd: '重启 Fastbootd',
    screenshot: '截图',
    refreshOverlay: '刷新率浮窗',
    installApk: '安装 APK',
    customCommands: '自定义命令',
    importBatFiles: '导入 .bat 文件',
    renameTab: '重命名标签',
    deleteTab: '删除标签',
    tabName: '标签名称',
    uptime: '运行时间',
    noBatFiles: '此标签中没有 .bat 文件。',
    importHint:
      '导入 .bat 文件——每次导入生成一个标签（例如每种机型一个），每个文件变成一个按钮，把其中的 adb 命令下发到所选设备。',
    toastRebootDone: '重启命令已执行',
    toastRebootFailed: '重启失败',
    toastScreenshotSaved: '截图已保存',
    toastScreenshotFailed: '截图失败',
    toastOverlayOn: '刷新率浮窗已开启',
    toastOverlayOff: '刷新率浮窗已关闭',
    toastOverlayFailed: '浮窗开关失败',
    toastColorSwitched: '色彩模式已切换',
    toastColorFailed: '色彩模式切换失败',
    toastRootDone: 'adb vivoroot 已执行',
    toastRootFailed: 'adb vivoroot 失败',
    toastApkInstalled: 'APK 已安装',
    toastApkFailed: 'APK 安装失败',
    toastImported: '命令已导入',
    toastImportFailed: '导入失败',
    toastTabCreated: '已创建标签“{name}”',
    toastRenameFailed: '重命名失败',
    toastTabDeleted: '标签已删除',
    toastDeleteFailed: '删除失败',
    toastTabRemoved: '已删除“{name}”',
    toastDispatched: '{name} 已下发',
    toastCommandsFinished: '{count} 条命令已完成',
    toastFinishedErrors: '{name} 执行完成但有错误',
    toastSeeOutput: '请查看下方输出',
    toastRunFailed: '{name} 失败',
  },
  connection: {
    wirelessConnection: '无线连接',
    connectionMode: '连接模式',
    oneClick: '一键连接',
    manual: '手动连接',
    deviceIp: '设备 IP',
    deviceIpPlaceholder: '设备 IP（例如 192.168.1.5）',
    port: 'Port',
    connect: '连接',
    connectIp: '连接 IP',
    name: '名称',
    deviceNameOptional: '设备名称（可选）',
    disconnect: '断开',
    backToUsb: '切回 USB',
    activateTcpip: 'Activate TCP/IP',
    installApkAfterConnecting: '连接后安装 APK',
    apkPath: 'APK 路径',
    apkPathPlaceholder: 'APK 路径（例如 E:\\ShowPattern\\app.apk）',
    savedDevices: '已保存设备',
    autoPortHint:
      '自动端口：9900 + IP 末段{derived}，失败时依次重试后面 3 个端口，并自动开启监听。',
    autoPortDerived: '（此 IP → {port}）',
    tcpipHint: 'Activate TCP/IP 会在有线连接时开启 {port} 端口的无线监听。',
    apkInstallFailed: 'APK 安装失败',
    apkInstallFailedHint: '如果错误提示签名不一致，请先卸载旧版本，再重新安装。',
    installError: '安装错误',
    toastIpRequired: '请输入 IP 地址',
    toastWirelessEnabled: '无线模式已开启',
    toastWirelessEnableFailed: '无法开启无线模式',
    toastApkInstalled: 'APK 已安装',
    toastCouldNotSaveDevice: '无法保存设备',
    toastConnected: '设备已连接',
    toastConnectionFailed: '连接失败',
    toastDisconnected: '设备已断开',
    toastDisconnectionFailed: '断开失败',
    toastBackToUsb: '已切回 USB',
    toastBackToUsbFailed: '无法切回 USB',
  },
  settings: {
    settings: '设置',
    preferences: '偏好设置',
    theme: '主题',
    themeDesc: '所有页面的界面外观',
    dark: '深色',
    light: '浅色',
    language: '语言',
    languageDesc: '界面语言',
    window: '窗口',
    maximized: '最大化',
    windowed: '窗口化',
    fullscreen: '全屏',
    maximizedDesc: '铺满屏幕',
    windowedDesc: '默认 1280×800',
    fullscreenDesc: '无边框',
    takesEffectNextLaunch: '下次启动时生效',
    defaultTerminalMode: '默认 Terminal 模式',
    defaultTerminalModeDesc: '打开 Terminal 时的初始模式',
    autoRefreshDevices: '自动刷新设备',
    autoRefreshDevicesDesc: '自动同步已连接设备',
    refreshInterval: '刷新间隔',
    refreshIntervalDesc: '同步频率（秒）',
    refreshIntervalAria: '刷新间隔（秒）',
    auditLogs: '审计日志',
    auditLogsDesc: '记录操作历史以便调试',
  },
}

const dictionaries: Record<Language, Dictionary> = { en, zh }

type DotPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${DotPaths<T[K]>}`
}[keyof T & string]

export type TranslationKey = DotPaths<Dictionary>
export type TranslationParams = Record<string, string | number>

function lookup(dict: Dictionary, key: string): string | undefined {
  let node: unknown = dict
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string' ? node : undefined
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}

export function translate(
  language: Language,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const text = lookup(dictionaries[language], key) ?? lookup(dictionaries.en, key) ?? key
  return interpolate(text, params)
}

interface I18nState {
  language: Language
  setLanguage: (language: Language) => void
}

// Render-only language state, mirroring useUIStore's theme: the
// persisted value lives in config.json and is synced in by
// AppShell/useSettings once the config query resolves.
export const useI18nStore = create<I18nState>((set) => ({
  language: 'en',
  setLanguage: (language) => set({ language }),
}))

export function normalizeLanguage(value: unknown): Language {
  return value === 'zh' ? 'zh' : 'en'
}

/** Translate outside React (event handlers, toasts). */
export function t(key: TranslationKey, params?: TranslationParams): string {
  return translate(useI18nStore.getState().language, key, params)
}

/** Translate inside components; re-renders when the language changes. */
export function useT(): (key: TranslationKey, params?: TranslationParams) => string {
  const language = useI18nStore((state) => state.language)
  return (key, params) => translate(language, key, params)
}
