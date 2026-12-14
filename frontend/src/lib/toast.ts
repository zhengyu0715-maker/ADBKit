import type { ReactNode } from 'react'
import { toast as glassToast } from '@/components/liquid-glass/glass-toast'

// Sonner-shaped call API for services and hooks, backed by the liquid-glass
// toaster. The glass `toast()` is module-level, so no show-function
// registration is needed: calls made before <GlassToaster /> mounts are
// queued by the toaster itself and rendered once it is placed.

export const toast = {
  success(title: ReactNode, meta?: { description?: ReactNode; duration?: number }) {
    glassToast.success(title, {
      description: meta?.description,
      duration: meta?.duration ?? 5000,
    })
  },
  error(title: ReactNode, meta?: { description?: ReactNode; duration?: number }) {
    glassToast.error(title, {
      description: meta?.description,
      duration: meta?.duration ?? 6000,
    })
  },
  info(title: ReactNode, meta?: { description?: ReactNode; duration?: number }) {
    glassToast.info(title, {
      description: meta?.description,
      duration: meta?.duration ?? 5000,
    })
  },
  warning(title: ReactNode, meta?: { description?: ReactNode; duration?: number }) {
    glassToast.warning(title, {
      description: meta?.description,
      duration: meta?.duration ?? 5000,
    })
  },
  message(title: ReactNode, meta?: { description?: ReactNode; duration?: number }) {
    toast.info(title, meta)
  },
  promise<T>(
    promise: Promise<T>,
    meta: {
      loading: ReactNode
      success: ReactNode | ((data: T) => unknown)
      error: ReactNode | ((err: ReactNode) => unknown)
    },
  ): Promise<T> {
    const toMessage = <V,>(value: ReactNode | ((v: V) => unknown), v: V): ReactNode =>
      typeof value === 'function' ? (value as (v: V) => ReactNode)(v) : value
    // The glass toaster turns the loading toast into the success/error
    // toast on the same id; the original promise is returned untouched so
    // callers still observe its settlement.
    glassToast.promise(promise, {
      loading: meta.loading,
      success: (data: T) => toMessage(meta.success, data),
      error: (err: unknown) => toMessage(meta.error, err as ReactNode),
    })
    return promise
  },
}
