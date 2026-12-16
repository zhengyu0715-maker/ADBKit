import {
  IconDeviceMobile,
  IconFolderOpen,
  IconRefresh,
  IconSearch,
  IconUsb,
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
      className="m3-surface flex h-full min-h-[320px] flex-col items-center justify-center gap-5 p-8 text-center"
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

export function NoDeviceState({ onRefresh, refreshing }: { onRefresh?: () => void; refreshing?: boolean }) {
  const tr = useT()
  return (
    <EmptyShell>
      <EmptyIcon>
        <IconDeviceMobile size={36} stroke={1.5} />
      </EmptyIcon>
      <VStack gap={1}>
        <Heading level={2} weight="semibold">{tr('files.noDeviceConnected')}</Heading>
        <Text type="body" color="secondary">{tr('files.connectDeviceToBrowse')}</Text>
      </VStack>
      {onRefresh && (
        <Button
          label={refreshing ? tr('files.scanning') : tr('files.refreshDevices')}
          icon={<IconRefresh size={18} stroke={1.75} className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} />}
          variant="primary"
          isDisabled={refreshing}
          onClick={onRefresh}
        />
      )}
    </EmptyShell>
  )
}

export function EmptyFolderState() {
  const tr = useT()
  return (
    <EmptyShell>
      <EmptyIcon>
        <IconFolderOpen size={36} stroke={1.5} />
      </EmptyIcon>
      <VStack gap={1}>
        <Heading level={2} weight="semibold">{tr('files.emptyFolderTitle')}</Heading>
        <Text type="body" color="secondary">{tr('files.emptyFolderDesc')}</Text>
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
        <Heading level={2} weight="semibold">{tr('files.noResults')}</Heading>
        <Text type="body" color="secondary">
          {tr('files.noResultsDesc', { term })}
        </Text>
      </VStack>
    </EmptyShell>
  )
}

export function UnmountedSdCardState({
  mountPoint,
  onRetry,
}: {
  mountPoint: string
  onRetry: () => void
}) {
  const tr = useT()
  return (
    <EmptyShell>
      <EmptyIcon>
        <IconUsb size={36} stroke={1.5} />
      </EmptyIcon>
      <VStack gap={1}>
        <Heading level={2} weight="semibold">{tr('files.sdCardNotAvailable')}</Heading>
        <Text type="body" color="secondary">
          {tr('files.sdCardNotAvailableDesc', { mountPoint })}
        </Text>
      </VStack>
      <Button
        label={tr('files.retry')}
        icon={<IconRefresh size={18} stroke={1.75} />}
        variant="secondary"
        onClick={onRetry}
      />
    </EmptyShell>
  )
}
