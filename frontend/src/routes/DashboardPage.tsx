import { motion, useReducedMotion } from 'motion/react'
import { IconRefresh } from '@tabler/icons-react'
import { Badge } from '@astryxdesign/core/Badge'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { useDevices } from '@/hooks/useDevices'
import { rebootDevice } from '@/services/deviceService'
import { DeviceStage } from '@/components/dashboard/DeviceStage'
import { NoDeviceState } from '@/components/apps/EmptyStates'
import { toast } from '@/lib/toast'
import { GLASS_REGULAR_TINT } from '@/lib/glass'
import { useT } from '@/lib/i18n'

export default function DashboardPage() {
  const tr = useT()
  const {
    devices,
    activeSerial,
    deviceInfo,
    nicknames,
    refreshing,
    refreshDevices,
  } = useDevices()

  const isOnline = deviceInfo?.state === 'device'

  const handleReboot = async (mode: string) => {
    if (!activeSerial) return
    try {
      const message = await rebootDevice(activeSerial, mode)
      toast.success(tr('dashboard.rebootSent'), { description: tr('dashboard.rebootModeDesc', { mode, message }) })
      setTimeout(() => refreshDevices(), 3000)
    } catch (e) {
      toast.error(tr('dashboard.rebootFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    }
  }

  const reduced = useReducedMotion()

  const container = {
    hidden: {},
    show: {
      transition: { staggerChildren: reduced ? 0 : 0.08, delayChildren: reduced ? 0 : 0.04 },
    },
  }
  const item = {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, y: 14 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: reduced ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] as const },
    },
  }

  if (!activeSerial || !deviceInfo) {
    return (
      <motion.div
        className="dashboard-scale js flex h-full min-h-0 flex-col gap-4 p-5"
        variants={container}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={item}>
          <Heading level={1} type="display-1" weight="semibold" maxLines={1}>
            {tr('nav.dashboard')}
          </Heading>
        </motion.div>
        <motion.div variants={item} className="min-h-0 flex-1">
          <NoDeviceState
            onRefresh={refreshDevices}
            refreshing={refreshing}
            description={tr('dashboard.noDeviceDesc')}
          />
        </motion.div>
      </motion.div>
    )
  }

  return (
    <motion.div
      className="dashboard-scale js flex h-full flex-col gap-4 p-5"
      variants={container}
      initial="hidden"
      animate="show"
    >
      <motion.div variants={item}>
      <HStack gap={3} vAlign="center" wrap="wrap" className="dashboard-header">
        <div className="min-w-0 flex-1">
          <Heading level={1} type="display-1" weight="semibold" maxLines={1}>
            {tr('nav.dashboard')}
          </Heading>
        </div>
        {devices.length > 0 && (
          isOnline
            ? <Badge variant="success" label={tr('dashboard.connected')} className="px-3 py-2 !text-[16px]" />
            : deviceInfo?.state === 'unauthorized'
              ? <Badge variant="warning" label={tr('dashboard.authorize')} className="px-3 py-2 !text-[16px]" />
              : <Badge variant="error" label={tr('dashboard.offline')} className="px-3 py-2 !text-[16px]" />
        )}
        <GlassButton
          tint={GLASS_REGULAR_TINT}
          size="lg"
          icon={<IconRefresh size={18} stroke={1.75} />}
          iconPosition="start"
          disabled={refreshing}
          onClick={refreshDevices}
          
        >
          {tr('common.refresh')}
        </GlassButton>
      </HStack>
      </motion.div>

      <motion.div variants={item} className="min-h-0 flex-1">
        <DeviceStage
          deviceInfo={deviceInfo}
          nickname={nicknames[activeSerial]}
          onReboot={handleReboot}
        />
      </motion.div>
    </motion.div>
  )
}
