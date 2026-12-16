import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from '@/lib/toast'
import { t } from '@/lib/i18n'
import {
  downloadPlatformTools,
  downloadScrcpy,
  onDownloadProgress,
  type DownloadProgressEvent,
} from '@/services/downloadService'

type DownloadName = 'adb' | 'fastboot' | 'scrcpy' | 'platform-tools'

interface DownloadState {
  downloading: boolean
  percent: number
  bytesReceived: number
  bytesTotal: number
  error: string | null
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return String(err)
}

export function useBinaryDownload() {
  const [state, setState] = useState<Record<string, DownloadState>>({})
  const activeRef = useRef<DownloadName | null>(null)

  useEffect(() => {
    const unsubscribe = onDownloadProgress((event: DownloadProgressEvent) => {
      if (event.name === 'platform-tools') {
        setState((prev) => ({
          ...prev,
          adb: {
            downloading: event.status !== 'done' && event.status !== 'error',
            percent: event.percent,
            bytesReceived: event.bytesReceived,
            bytesTotal: event.bytesTotal,
            error: event.status === 'error' ? t('setup.toastDownloadFailed') : null,
          },
          fastboot: {
            downloading: event.status !== 'done' && event.status !== 'error',
            percent: event.percent,
            bytesReceived: event.bytesReceived,
            bytesTotal: event.bytesTotal,
            error: event.status === 'error' ? t('setup.toastDownloadFailed') : null,
          },
        }))
        if (event.status === 'done') {
          activeRef.current = null
          toast.success(t('setup.toastPlatformToolsDownloaded'), {
            description: t('setup.toastPlatformToolsReady'),
          })
        }
        if (event.status === 'error') {
          activeRef.current = null
          toast.error(t('setup.toastPlatformToolsDownloadFailed'))
        }
      } else if (event.name === 'scrcpy') {
        setState((prev) => ({
          ...prev,
          scrcpy: {
            downloading: event.status !== 'done' && event.status !== 'error',
            percent: event.percent,
            bytesReceived: event.bytesReceived,
            bytesTotal: event.bytesTotal,
            error: event.status === 'error' ? t('setup.toastDownloadFailed') : null,
          },
        }))
        if (event.status === 'done') {
          activeRef.current = null
          toast.success(t('setup.toastScrcpyDownloaded'), {
            description: t('setup.toastScrcpyReady'),
          })
        }
        if (event.status === 'error') {
          activeRef.current = null
          toast.error(t('setup.toastScrcpyDownloadFailed'))
        }
      }
    })

    return () => {
      unsubscribe()
    }
  }, [])

  const download = useCallback(async (name: DownloadName) => {
    activeRef.current = name
    setState((prev) => ({
      ...prev,
      [name === 'platform-tools' ? 'adb' : name]: {
        downloading: true,
        percent: 0,
        bytesReceived: 0,
        bytesTotal: 0,
        error: null,
      },
    }))

    try {
      if (name === 'platform-tools' || name === 'adb' || name === 'fastboot') {
        await downloadPlatformTools()
      } else {
        await downloadScrcpy()
      }
    } catch (err) {
      const msg = getErrorMessage(err)
      setState((prev) => ({
        ...prev,
        [name === 'platform-tools' ? 'adb' : name]: {
          downloading: false,
          percent: 0,
          bytesReceived: 0,
          bytesTotal: 0,
          error: msg,
        },
      }))
      toast.error(t('setup.toastDownloadFailed'), { description: msg })
      activeRef.current = null
    }
  }, [])

  function getState(name: DownloadName): DownloadState {
    const key = name === 'platform-tools' ? 'adb' : name
    return (
      state[key] ?? {
        downloading: false,
        percent: 0,
        bytesReceived: 0,
        bytesTotal: 0,
        error: null,
      }
    )
  }

  return {
    getState,
    download,
    isDownloading: (name: DownloadName) => getState(name).downloading,
  }
}
