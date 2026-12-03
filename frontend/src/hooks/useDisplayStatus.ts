import { useEffect, useCallback, useState } from 'react'
import { getDisplayStatus } from '@/services/deviceService'
import { useMetricsHistoryStore } from '@/stores/metricsHistoryStore'
import type { DisplayStatus } from '@/lib/types'

const DISPLAY_POLL_INTERVAL = 5000

export function useDisplayStatus(serial: string, isActive: boolean) {
  const [status, setStatus] = useState<DisplayStatus | null>(null)
  const pushRefresh = useMetricsHistoryStore((state) => state.pushRefresh)

  const refresh = useCallback(async () => {
    if (!serial || !isActive) {
      setStatus(null)
      return
    }
    try {
      const next = await getDisplayStatus(serial)
      setStatus(next)
      if (next.refreshRateHz > 0) {
        pushRefresh(next.refreshRateHz)
      }
    } catch {
      // Display readings are best-effort; keep the last known values.
    }
  }, [serial, isActive, pushRefresh])

  useEffect(() => {
    if (!serial || !isActive) {
      setStatus(null)
      return
    }

    void refresh()

    const intervalId = window.setInterval(() => {
      if (document.hidden) return
      void refresh()
    }, DISPLAY_POLL_INTERVAL)

    function handleVisibilityChange() {
      if (!document.hidden) void refresh()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [serial, isActive, refresh])

  return { status, refresh }
}
