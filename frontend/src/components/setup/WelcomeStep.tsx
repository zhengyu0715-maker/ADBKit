import { useEffect } from 'react'
import { motion } from 'motion/react'
import { Button } from '@astryxdesign/core/Button'
import { useSetupWizardStore } from '@/stores/useSetupWizardStore'
import { getSetupState } from '@/services/binaryService'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { t, useT, type TranslationKey } from '@/lib/i18n'
import {
  IconDeviceDesktop as Monitor,
  IconDeviceMobile as Smartphone,
  IconTerminal as Terminal
} from "@tabler/icons-react"

function detectOS(): string {
  const ua = navigator.userAgent.toLowerCase()
  if (ua.includes('linux')) return 'Linux'
  if (ua.includes('windows')) return 'Windows'
  if (ua.includes('mac')) return 'macOS'
  return t('setup.unknownOs')
}

const REQUIRED_BINARIES: { key: string; name: string; description: TranslationKey; icon: typeof Terminal }[] = [
  { key: 'adb', name: 'ADB', description: 'setup.adbDesc', icon: Terminal },
  { key: 'fastboot', name: 'Fastboot', description: 'setup.fastbootDesc', icon: Smartphone },
  { key: 'scrcpy', name: 'Scrcpy', description: 'setup.scrcpyDesc', icon: Monitor },
]

export function WelcomeStep() {
  const tr = useT()
  const { nextStep, setSetupState } = useSetupWizardStore()
  const osName = detectOS()
  const reduced = useReducedMotion()

  useEffect(() => {
    let active = true
    const silentScan = async () => {
      try {
        const state = await getSetupState()
        if (active) {
          setSetupState(state)
        }
      } catch {
        // fail silently
      }
    }
    void silentScan()
    return () => {
      active = false
    }
  }, [setSetupState])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <motion.div
        className="flex flex-col gap-3"
        initial={reduced ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0 } : { duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      >
        <img src="/logo.webp" alt="" className="h-16 w-16 object-contain" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-4xl font-semibold tracking-tight text-foreground">
            {tr('setup.welcomeTitle')}
          </h1>
          <p className="max-w-xl text-[16px] leading-7 text-muted-foreground">
            {tr('setup.welcomeDesc')}
          </p>
        </div>
      </motion.div>

      <div className="mt-8 flex flex-col gap-3">
        {REQUIRED_BINARIES.map(({ name, description, icon: Icon }, i) => (
            <motion.div
              key={name}
              className="flex items-start gap-4 rounded-xl border border-border bg-background px-5 py-4"
              initial={reduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.32, delay: 0.08 + i * 0.06, ease: [0.16, 1, 0.3, 1] }
              }
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="h-5 w-5" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[16px] font-medium text-foreground">{name}</span>
                <p className="text-[14px] leading-6 text-muted-foreground">{tr(description)}</p>
              </div>
            </motion.div>
        ))}
      </div>

      <motion.footer
        className="mt-auto flex flex-col gap-6 pt-6 sm:flex-row sm:items-center sm:justify-between"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={reduced ? { duration: 0 } : { duration: 0.32, delay: 0.28 }}
      >
        <span className="text-[14px] text-muted-foreground">
          {tr('setup.hostDetected')} <span className="font-medium text-foreground">{osName}</span>
        </span>
        <Button variant="primary" onClick={nextStep} size="md" className="h-11 px-7 text-[16px]" label={tr('setup.continue')} />
      </motion.footer>
    </div>
  )
}
