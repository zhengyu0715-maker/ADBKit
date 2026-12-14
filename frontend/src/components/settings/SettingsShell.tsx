import { motion } from 'motion/react'
import { Heading } from '@astryxdesign/core/Heading'
import { useSettings } from '@/hooks/useSettings'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { normalizeLanguage, useT } from '@/lib/i18n'
import { Skeleton } from '@astryxdesign/core/Skeleton'
import { BinaryManager } from './BinaryManager'
import { PreferencesPanel } from './PreferencesPanel'
import { AuditLogsPanel } from './AuditLogsPanel'
import { AboutPanel } from './AboutPanel'

const EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1]

export function SettingsShell() {
  const t = useT()
  const reduced = useReducedMotion()

  const enter = (delay: number) => ({
    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : 0.22, delay: reduced ? 0 : delay, ease: EASE },
  })

  const {
    appConfig,
    preferencesDraft,
    loadingConfig,
    error,
    applyPreferences,
    setLanguage,
  } = useSettings()

  if (loadingConfig && !appConfig) {
    return (
      <div className="dashboard-scale flex h-full flex-col gap-4 p-5">
        <Skeleton height={40} width={192} radius={2} />
        <Skeleton height={256} width="100%" radius={4} />
        <Skeleton height={160} width="100%" radius={4} />
      </div>
    )
  }

  return (
    <div className="dashboard-scale relative flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-5">
      <motion.header {...enter(0)}>
        <Heading level={1} type="display-1" weight="semibold" maxLines={1}>
          {t('settings.settings')}
        </Heading>
      </motion.header>

      <motion.div {...enter(0.05)}>
        <PreferencesPanel
          preferences={preferencesDraft}
          errorMessage={error}
          onApply={(partial) => void applyPreferences(partial)}
          language={normalizeLanguage(appConfig?.language)}
          onLanguageChange={(language) => void setLanguage(language)}
        />
      </motion.div>

      <motion.div {...enter(0.1)}>
        <BinaryManager />
      </motion.div>

      <motion.div {...enter(0.2)}>
        <AuditLogsPanel />
      </motion.div>

      <motion.div {...enter(0.25)}>
        <AboutPanel />
      </motion.div>
    </div>
  )
}