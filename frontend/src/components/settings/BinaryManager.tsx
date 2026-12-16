import { useSettings } from '@/hooks/useSettings'
import { BinaryModuleCard } from './BinaryModuleCard'
import {
  clearCustomBinary,
  getBinaryStatus,
  selectBinaryFile,
  selectPlatformToolsDirectory,
  setCustomBinary,
} from '@/services/binaryService'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Skeleton } from '@astryxdesign/core/Skeleton'
import { SettingsSection } from './SettingsSection'
import {
  IconBinary as Binary
} from "@tabler/icons-react"
import { toast } from '@/lib/toast'
import type { BinaryInfo } from '@/lib/types'
import { useT } from '@/lib/i18n'

const BINARY_NAMES: { key: 'adb' | 'fastboot' | 'scrcpy'; displayName: string }[] = [
  { key: 'adb', displayName: 'ADB' },
  { key: 'fastboot', displayName: 'Fastboot' },
  { key: 'scrcpy', displayName: 'scrcpy' },
]

export function BinaryManager() {
  const tr = useT()
  const queryClient = useQueryClient()
  const { loadConfig } = useSettings()

  const binaryQuery = useQuery({
    queryKey: ['settings', 'binary-status'],
    queryFn: getBinaryStatus,
  })

  const status = binaryQuery.data
  const loading = binaryQuery.isLoading || binaryQuery.isFetching

  function reload() {
    queryClient.invalidateQueries({ queryKey: ['settings', 'binary-status'] })
    void loadConfig()
  }

  async function handleSavePath(name: 'adb' | 'fastboot' | 'scrcpy', path: string) {
    try {
      await setCustomBinary(name, path)
      toast.success(tr('settings.pathUpdated', { name }), { description: path })
      reload()
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tr('settings.failedSavePath'))
      return false
    }
  }

  async function handleBrowseFile(name: 'adb' | 'fastboot' | 'scrcpy') {
    try {
      const path = await selectBinaryFile(name)
      if (!path) return
      await setCustomBinary(name, path)
      toast.success(tr('settings.pathUpdated', { name }), { description: path })
      reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tr('settings.selectionFailed'))
    }
  }

  async function handleBrowseFolder() {
    try {
      const selection = await selectPlatformToolsDirectory()
      if (!selection.directory) return
      await setCustomBinary('adb', selection.adbPath)
      await setCustomBinary('fastboot', selection.fastbootPath)
      toast.success(tr('settings.platformToolsApplied'))
      reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tr('settings.folderSelectionFailed'))
    }
  }

  async function handleClear(name: 'adb' | 'fastboot' | 'scrcpy') {
    try {
      await clearCustomBinary(name)
      toast.success(tr('settings.pathCleared', { name }))
      reload()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tr('settings.clearFailed'))
    }
  }

  return (
    <SettingsSection icon={<Binary size={20} stroke={1.75} />} title={tr('settings.binaries')}>
      {loading && !status ? (
        <div className="flex flex-col gap-2">
          <Skeleton height={48} width="100%" radius={4} />
          <Skeleton height={48} width="100%" radius={4} />
          <Skeleton height={48} width="100%" radius={4} />
        </div>
      ) : (
        <div className="divide-y divide-border/40">
          {BINARY_NAMES.map(({ key, displayName }, index) => (
            <BinaryModuleCard
              key={key}
              displayName={displayName}
              status={status?.[key] as BinaryInfo | undefined}
              loading={loading}
              isLast={index === BINARY_NAMES.length - 1}
              onDetect={reload}
              onBrowseFile={() => void handleBrowseFile(key)}
              onBrowseFolder={key === 'adb' || key === 'fastboot' ? () => void handleBrowseFolder() : undefined}
              onClear={() => void handleClear(key)}
              onSavePath={(path) => handleSavePath(key, path)}
            />
          ))}
        </div>
      )}
    </SettingsSection>
  )
}
