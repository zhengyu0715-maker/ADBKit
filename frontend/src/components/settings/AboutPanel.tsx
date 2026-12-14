import { useState } from 'react'
import { IconInfoCircle, IconRefresh, IconDownload, IconExternalLink } from '@tabler/icons-react'
import { Browser } from '@wailsio/runtime'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { APP_VERSION } from '@/lib/version'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import { useT } from '@/lib/i18n'
import { toast } from '@/lib/toast'
import { checkForUpdate, downloadAndInstallUpdate } from '@/services/updateService'
import type { UpdateInfo } from '../../../bindings/ADBKit/internal/app/models'
import { SettingsSection } from './SettingsSection'

// About: shows the app version. The version comes from the nearest Git tag
// (see scripts/set-version.sh); CI refreshes it at build time, so a release
// build always shows its tag. Local dev builds show the nearest tag or
// 0.0.0-dev when no tag is reachable.
//
// Online update (F3): installer version only, manual check only. The
// "Check for updates" button asks GitHub for the latest release; if one is
// newer, the panel shows its notes and a "Download and install" button.
// GitHub unreachable is just a failed check, never a startup block (no
// auto-check exists). The download is verified (size + MZ + NSIS marker)
// before the installer is launched; the app quits so the installer can
// replace it, and the installer relaunches the app when done.
const RELEASE_PAGE_URL = 'https://github.com/zhengyu0715-maker/ADBKit/releases/latest'

type UpdateState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'upToDate' }
  | { kind: 'available'; info: UpdateInfo }
  | { kind: 'downloading' }
  | { kind: 'installing' }
  | { kind: 'error'; message: string }

export function AboutPanel() {
  const t = useT()
  const [update, setUpdate] = useState<UpdateState>({ kind: 'idle' })

  const busy = update.kind === 'checking' || update.kind === 'downloading' || update.kind === 'installing'

  const handleCheck = async () => {
    setUpdate({ kind: 'checking' })
    try {
      const info = await checkForUpdate()
      if (!info) {
        setUpdate({ kind: 'upToDate' })
        return
      }
      setUpdate(info.available ? { kind: 'available', info } : { kind: 'upToDate' })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setUpdate({ kind: 'error', message })
      toast.error(t('settings.updateCheckFailed'), { description: message })
    }
  }

  const handleInstall = async () => {
    if (update.kind !== 'available') return
    const info = update.info
    setUpdate({ kind: 'downloading' })
    try {
      await downloadAndInstallUpdate(info.downloadUrl, info.assetSize)
      setUpdate({ kind: 'installing' })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setUpdate({ kind: 'error', message })
      toast.error(t('settings.updateCheckFailed'), { description: message })
    }
  }

  return (
    <SettingsSection icon={<IconInfoCircle size={18} stroke={1.75} />} title={t('settings.about')}>
      <VStack gap={3}>
        <VStack gap={1}>
          <HStack gap={2} vAlign="center">
            <Text type="body" color="secondary">
              {t('settings.version')}
            </Text>
            <Text type="body" weight="semibold" hasTabularNumbers>
              v{APP_VERSION}
            </Text>
          </HStack>
          <Text type="body" color="secondary">
            {t('settings.versionFromTag')}
          </Text>
        </VStack>

        <HStack gap={2} vAlign="center">
          <GlassButton
            tint={GLASS_REGULAR_TINT}
            size="md"
            icon={<IconRefresh size={16} stroke={1.75} />}
            iconPosition="start"
            disabled={busy}
            onClick={() => void handleCheck()}
          >
            {update.kind === 'checking' ? t('settings.updateChecking') : t('settings.updateCheck')}
          </GlassButton>
          {/* Release page fallback (user request 2026-12-14): on networks
              where api.github.com is blocked but github.com opens, the
              check above can never succeed — download manually instead. */}
          <GlassButton
            tint={GLASS_REGULAR_TINT}
            size="md"
            icon={<IconExternalLink size={16} stroke={1.75} />}
            iconPosition="start"
            onClick={() => void Browser.OpenURL(RELEASE_PAGE_URL)}
          >
            {t('settings.releasePage')}
          </GlassButton>
        </HStack>
        <Text type="body" color="secondary">
          {t('settings.releasePageHint')}
        </Text>

        {update.kind === 'upToDate' && (
          <Text type="body" color="secondary">
            {t('settings.updateUpToDate')}
          </Text>
        )}

        {update.kind === 'error' && (
          <Text type="body" color="secondary">
            {t('settings.updateCheckFailed')}: {update.message}
          </Text>
        )}

        {update.kind === 'available' && (
          <VStack gap={2}>
            <Text type="body" weight="semibold">
              {t('settings.updateAvailable', { version: `v${update.info.latestVersion}` })}
            </Text>
            {update.info.releaseNotes && (
              <VStack gap={1}>
                <Text type="body" color="secondary">
                  {t('settings.updateReleaseNotes')}
                </Text>
                <div className="max-h-40 overflow-y-auto rounded-xl bg-[var(--color-background-muted)]/50 px-4 py-2.5">
                  <Text type="body" color="secondary">
                    {update.info.releaseNotes}
                  </Text>
                </div>
              </VStack>
            )}
            {update.info.installSupported ? (
              <HStack gap={2} vAlign="center">
                <GlassButton
                  material="tinted"
                  size="md"
                  icon={<IconDownload size={16} stroke={1.75} />}
                  iconPosition="start"
                  disabled={busy}
                  onClick={() => void handleInstall()}
                  className="bg-[var(--color-accent)] text-[var(--color-on-accent)]"
                >
                  {t('settings.updateDownloadInstall')}
                </GlassButton>
              </HStack>
            ) : (
              <Text type="body" color="secondary">
                {t('settings.updateWindowsOnly')}
              </Text>
            )}
          </VStack>
        )}

        {update.kind === 'downloading' && (
          <Text type="body" color="secondary">
            {t('settings.updateDownloading')}
          </Text>
        )}

        {update.kind === 'installing' && (
          <Text type="body" color="secondary">
            {t('settings.updateInstallStarted')}
          </Text>
        )}
      </VStack>
    </SettingsSection>
  )
}
