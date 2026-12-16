import { ErrorBoundary } from 'react-error-boundary'
import { useT } from '@/lib/i18n'

function RouteErrorFallback({
  error,
  resetErrorBoundary,
}: {
  error: unknown
  resetErrorBoundary: () => void
}) {
  const tr = useT()
  const message = error instanceof Error ? error.message : tr('common.unknownError')

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <div>
        <h1 className="text-[18px] font-semibold text-destructive">{tr('common.somethingWrong')}</h1>
        <p className="mt-1 max-w-sm text-[14px] text-muted-foreground">{message}</p>
      </div>
      <button
        onClick={resetErrorBoundary}
        className="rounded-md bg-primary-container px-4 py-2 text-[14px] font-medium text-primary-foreground transition-colors hover:bg-primary-container/90"
      >
        {tr('common.tryAgain')}
      </button>
    </div>
  )
}

function GlobalErrorFallback({
  error,
  resetErrorBoundary,
}: {
  error: unknown
  resetErrorBoundary: () => void
}) {
  const tr = useT()
  const message = error instanceof Error ? error.message : tr('common.unknownError')
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <div>
        <h1 className="text-[18px] font-semibold text-destructive">{tr('common.applicationError')}</h1>
        <p className="mt-1 max-w-sm text-[14px] text-muted-foreground">{message}</p>
      </div>
      <button
        onClick={resetErrorBoundary}
        className="rounded-md bg-primary-container px-4 py-2 text-[14px] font-medium text-primary-foreground transition-colors hover:bg-primary-container/90"
      >
        {tr('common.tryAgain')}
      </button>
    </div>
  )
}

export function AppErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary
      FallbackComponent={GlobalErrorFallback}
      onReset={() => window.location.reload()}
    >
      {children}
    </ErrorBoundary>
  )
}

export function RouteErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
      {children}
    </ErrorBoundary>
  )
}
