import {
  IconDeviceMobile,
  IconPackageImport,
  IconRefresh,
  IconSearch,
} from "@tabler/icons-react"
import { motion } from 'motion/react'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useT } from '@/lib/i18n'

function EmptyShell({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={reduced ? { duration: 0.15 } : { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      className="m3-surface flex h-full flex-col items-center justify-center gap-5 p-8 text-center"
    >
      {children}
    </motion.div>
  )
}

function EmptyIcon({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[var(--color-background-muted)] text-[var(--color-text-secondary)]">
      {children}
    </div>
  )
}

export function NoDeviceState({ onRefresh, refreshing, description }: { onRefresh?: () => void; refreshing?: boolean; description?: string }) {
  const tr = useT()
  return (
    <EmptyShell>
      <EmptyIcon>
        <IconDeviceMobile size={36} stroke={1.5} />
      </EmptyIcon>
      <VStack gap={1}>
        <Heading level={2} weight="semibold">{tr('apps.noDeviceConnected')}</Heading>
        <Text type="body" color="secondary">{description ?? tr('apps.connectDeviceHint')}</Text>
      </VStack>
      {onRefresh && (
        <Button
          label={refreshing ? tr('apps.scanning') : tr('apps.refreshDevices')}
          icon={<IconRefresh size={18} stroke={1.75} className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} />}
          variant="primary"
          isDisabled={refreshing}
          onClick={onRefresh}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus-ring)]"
        />
      )}
    </EmptyShell>
  )
}
export function NoPackagesState({ filter }: { filter: string }) {
  const tr = useT()
  return (
    <EmptyShell>
      <EmptyIcon>
        <IconPackageImport size={36} stroke={1.5} />
      </EmptyIcon>
      <VStack gap={1}>
        <Heading level={2} weight="semibold">{tr('apps.noPackagesFound')}</Heading>
        <Text type="body" color="secondary">
          {filter === 'user'
            ? tr('apps.noUserApps')
            : filter === 'system'
              ? tr('apps.noSystemPackages')
              : tr('apps.noPackagesOnDevice')}
        </Text>
      </VStack>
    </EmptyShell>
  )
}

export function NoSearchResultsState({ term }: { term: string }) {
  const tr = useT()
  return (
    <EmptyShell>
      <EmptyIcon>
        <IconSearch size={36} stroke={1.5} />
      </EmptyIcon>
      <VStack gap={1}>
        <Heading level={2} weight="semibold">{tr('apps.noResults')}</Heading>
        <Text type="body" color="secondary">
          {tr('apps.noMatchTryDifferent', { term })}
        </Text>
      </VStack>
    </EmptyShell>
  )
}
