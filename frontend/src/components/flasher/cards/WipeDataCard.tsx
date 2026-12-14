import { GlassSlideToConfirm } from '@/components/liquid-glass/glass-slide-to-confirm'
import { useFlasher } from '@/hooks/useFlasher'
import {
  IconAlertTriangle,
} from "@tabler/icons-react"

interface WipeDataCardProps {
  disabled?: boolean
}

const ERASED_ITEMS = ['All user data and personal files', 'Installed apps and their data', 'Accounts and device settings']

export function WipeDataCard({ disabled }: WipeDataCardProps) {
  const { activeFastbootSerial, runningWipe, executeWipeData } = useFlasher()
  const hasDevice = !!activeFastbootSerial && !disabled

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="mb-6">
        <h3 className="flex items-center gap-3 text-[32px] font-semibold tracking-tight text-[var(--color-text-error)]">
          <IconAlertTriangle size={20} stroke={1.75} />
          Wipe Data
        </h3>
        <p className="mt-1 text-[16px] text-[var(--color-text-secondary)]">
          Permanent factory reset over fastboot, cannot be undone
        </p>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto scroll-pad">
        <p className="text-[16px] font-semibold text-[var(--color-text-primary)]">This erases:</p>
        <ul className="space-y-3">
          {ERASED_ITEMS.map((item) => (
            <li
              key={item}
              className="flex items-center gap-3.5 rounded-2xl bg-[color-mix(in_srgb,var(--color-error)_8%,transparent)] px-5 py-4 text-[16px] font-medium text-[var(--color-text-primary)]"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-error)]" />
              {item}
            </li>
          ))}
        </ul>
        <p className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">
          Back up anything you need first. After the wipe the device boots to the setup screen.
        </p>
      </div>

      <footer className="mt-6 border-t border-[color-mix(in_srgb,var(--color-error)_25%,transparent)] pt-5">
        <GlassSlideToConfirm
          onConfirm={async () => {
            // executeWipeData toasts the failure itself; throwing here only
            // keeps the slider out of its success state.
            if (!(await executeWipeData())) throw new Error('wipe failed')
          }}
          pendingLabel="Wiping device…"
          successLabel="Wipe complete"
          errorLabel="Wipe failed — slide to retry"
          fillClassName="bg-[var(--color-error)] text-[var(--color-on-error)]"
          resetAfter={5000}
          disabled={!hasDevice || runningWipe}
        >
          Slide to wipe everything
        </GlassSlideToConfirm>
      </footer>
    </div>
  )
}
