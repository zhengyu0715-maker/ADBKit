import { IconInfoCircle, IconExternalLink } from '@tabler/icons-react'
import { Browser } from '@wailsio/runtime'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { VStack } from '@astryxdesign/core/VStack'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { APP_VERSION } from '@/lib/version'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import { useT } from '@/lib/i18n'
import { SettingsSection } from './SettingsSection'

// About: shows the app version. The version comes from the nearest Git tag
// (see scripts/set-version.sh); CI refreshes it at build time, so a release
// build always shows its tag. Local dev builds show the nearest tag or
// 0.0.0-dev when no tag is reachable.
//
// Updates (v3.6.1, user decision): no in-app update check — on the user's
// company network the check could never reach GitHub and only ever showed
// a failure. The panel just links to the GitHub release page to download
// the latest installer manually. Backend update code stays unused.
const RELEASE_PAGE_URL = 'https://github.com/zhengyu0715-maker/ADBKit/releases/latest'

export function AboutPanel() {
  const t = useT()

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
      </VStack>
    </SettingsSection>
  )
}
