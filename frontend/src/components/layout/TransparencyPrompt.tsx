import { useEffect, useState } from 'react'
import {
  EnableSystemTransparency,
  SystemTransparencyEnabled,
} from '../../../bindings/ADBKit/internal/app/app'
import { toast } from '@/lib/toast'

const DISMISSED_KEY = 'adbkit.transparencyPromptDismissed'

// Windows transparency-effects fallback (v3.6.0): when the system setting
// is off, glass controls lose their backdrop and readability drops. The
// app applies an opaque fallback (html[data-transparency='off'] in
// index.css) and offers a one-click enable. The system setting is only
// ever changed by this explicit user click, never by the installer.
export function TransparencyPrompt() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    let alive = true
    SystemTransparencyEnabled()
      .then((enabled) => {
        if (!alive) return
        if (!enabled) {
          document.documentElement.dataset.transparency = 'off'
          if (!localStorage.getItem(DISMISSED_KEY)) setShow(true)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (!show) return null

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, '1')
    setShow(false)
  }

  const enable = async () => {
    try {
      await EnableSystemTransparency()
      delete document.documentElement.dataset.transparency
      setShow(false)
      toast.success('Transparency effects enabled', {
        description: 'If the glass look does not return immediately, restart ADBKit.',
      })
    } catch {
      toast.error('Could not enable transparency effects', {
        description: 'Turn it on in Windows Settings → Personalization → Colors.',
      })
    }
  }

  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-50 flex w-[min(34rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-3 rounded-3xl border border-border/60 bg-[var(--color-background-card)] px-5 py-3.5 shadow-2xl"
    >
      <p className="min-w-0 flex-1 text-[14px] leading-snug text-[var(--color-text-primary)]">
        Windows transparency effects are off, so the glass interface may be hard to read.
        ADBKit switched to a solid fallback.
      </p>
      <button
        type="button"
        onClick={() => void enable()}
        className="shrink-0 rounded-full bg-[var(--color-accent)] px-4 py-2 text-[14px] font-semibold text-[var(--color-on-accent)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
      >
        Enable transparency
      </button>
      <button
        type="button"
        onClick={dismiss}
        className="shrink-0 rounded-full px-3 py-2 text-[14px] font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-background-muted)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
      >
        Dismiss
      </button>
    </div>
  )
}
