import { useEffect, useCallback, useState } from 'react'
import { getRootStatus } from '@/services/deviceService'
import type { RootStatus } from '@/lib/types'

// useRootStatus probes the device shell for root once per connection
// (serial / active change). Root persists until disconnect, so there is
// deliberately no polling interval; callers re-probe explicitly after a
// root action via the returned refresh.
export function useRootStatus(serial: string, isActive: boolean) {
  const [status, setStatus] = useState<RootStatus | null>(null)

  const refresh = useCallback(async () => {
    if (!serial || !isActive) {
      setStatus(null)
      return
    }
    try {
      setStatus(await getRootStatus(serial))
    } catch {
      // Best-effort: keep the last known value on probe failure.
    }
  }, [serial, isActive])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { status, refresh }
}
