import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  IconFileCode,
  IconLoader2,
  IconRefresh,
  IconUpload,
  IconSearch,
} from '@tabler/icons-react'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Text } from '@astryxdesign/core/Text'
import { HStack } from '@astryxdesign/core/HStack'
import { Selector } from '@astryxdesign/core/Selector'
import { GlassTabs } from '@/components/liquid-glass'
import { useDevices } from '@/hooks/useDevices'
import { DeviceManagerSheet } from '@/components/devices/DeviceManagerSheet'
import { useAppManager } from '@/hooks/useAppManager'
import { useDebloater } from '@/hooks/useDebloater'
import { onFileDrop } from '@/services/fileDropService'
import { selectApkFile } from '@/services/packageService'
import { PackageTable } from '@/components/apps/PackageTable'
import { BatchBar } from '@/components/apps/BatchBar'
import { InstallApkDialog } from '@/components/apps/InstallApkDialog'
import { PackageDetailSheet } from '@/components/apps/PackageDetailSheet'
import { PackagePermissionsDialog } from '@/components/apps/PackagePermissionsDialog'
import { ConfirmDialog } from '@/components/apps/ConfirmDialog'
import { DebloaterView } from '@/components/apps/DebloaterView'
import { DebloaterConfirmDialog } from '@/components/apps/DebloaterConfirmDialog'
import { DebloaterCatalogDialog } from '@/components/apps/DebloaterCatalogDialog'
import { RestoreView } from '@/components/apps/RestoreView'
import {
  NoDeviceState,
  NoPackagesState,
  NoSearchResultsState,
} from '@/components/apps/EmptyStates'
import type {
  AppsViewMode,
  DebloatRiskFilter,
  DebloatTypeFilter,
  DebloatVendorFilter,
  PackageFilter,
  PackageSortOrder,
  PackageStatusFilter,
} from '@/lib/types'
import { useT, type TranslationKey } from '@/lib/i18n'

const SOURCE_TABS: { value: PackageFilter; labelKey: TranslationKey }[] = [
  { value: 'user', labelKey: 'apps.user' },
  { value: 'system', labelKey: 'apps.system' },
  { value: 'all', labelKey: 'apps.all' },
]

const STATUS_TABS: { value: PackageStatusFilter; labelKey: TranslationKey }[] = [
  { value: 'all', labelKey: 'apps.any' },
  { value: 'enabled', labelKey: 'apps.enabled' },
  { value: 'disabled', labelKey: 'apps.disabled' },
]

const SORT_OPTIONS: { value: PackageSortOrder; labelKey: TranslationKey }[] = [
  { value: 'az', labelKey: 'apps.sortAz' },
  { value: 'za', labelKey: 'apps.sortZa' },
  { value: 'size-desc', labelKey: 'apps.largestFirst' },
  { value: 'size-asc', labelKey: 'apps.smallestFirst' },
]

const VENDOR_OPTIONS: { value: DebloatVendorFilter; labelKey: TranslationKey }[] = [
  { value: 'all', labelKey: 'apps.allVendors' },
  { value: 'xiaomi', labelKey: 'apps.xiaomi' },
  { value: 'google', labelKey: 'apps.google' },
  { value: 'third-party', labelKey: 'apps.partner' },
  { value: 'custom', labelKey: 'apps.custom' },
]

const RISK_OPTIONS: { value: DebloatRiskFilter; labelKey: TranslationKey }[] = [
  { value: 'all', labelKey: 'apps.allRisks' },
  { value: 'safe', labelKey: 'apps.safe' },
  { value: 'caution', labelKey: 'apps.caution' },
]

const TYPE_OPTIONS: { value: DebloatTypeFilter; labelKey: TranslationKey }[] = [
  { value: 'all', labelKey: 'apps.allTypes' },
  { value: 'system', labelKey: 'apps.system' },
  { value: 'user', labelKey: 'apps.user' },
]

const RESTORE_FILTER_OPTIONS: { value: string; labelKey: TranslationKey }[] = [
  { value: 'all', labelKey: 'apps.allUninstalled' },
  { value: 'catalog', labelKey: 'apps.catalogOnly' },
]

export default function AppsPage() {
  const tr = useT()
  const reduced = useReducedMotion()
  const appManager = useAppManager()
  const debloater = useDebloater()

  const [installDialogOpen, setInstallDialogOpen] = useState(false)
  const [installApkPath, setInstallApkPath] = useState<string | undefined>()
  const [managerOpen, setManagerOpen] = useState(false)
  const [detailPackage, setDetailPackage] = useState<string | null>(null)
  const [permissionsPackage, setPermissionsPackage] = useState<string | null>(null)
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false)
  const [debloatConfirmAction, setDebloatConfirmAction] = useState<'debloat' | 'disable' | null>(null)
  const [confirmAction, setConfirmAction] = useState<{
    title: string
    description: string
    variant: 'default' | 'destructive'
    confirmLabel: string
    onConfirm: () => void
  } | null>(null)

  useEffect(() => {
    return onFileDrop((paths) => {
      const apkPath = paths.find((p) => p.toLowerCase().endsWith('.apk'))
      if (!apkPath) return
      setInstallApkPath(apkPath)
      setInstallDialogOpen(true)
    })
  }, [])

  const { activeSerial, refreshing, refreshDevices } = useDevices()

  if (!activeSerial) {
    return (
      <div className="dashboard-scale flex h-full min-h-0 flex-col gap-4 p-5">
        <Heading level={1} type="display-1" weight="semibold">{tr('apps.appsTitle')}</Heading>
        <div className="min-h-0 flex-1">
          <NoDeviceState onRefresh={refreshDevices} refreshing={refreshing} />
        </div>
        <DeviceManagerSheet open={managerOpen} onClose={() => setManagerOpen(false)} />
      </div>
    )
  }

  const totalPackages = appManager.allPackages.length
  const enabledPackages = appManager.allPackages.filter((p) => p.isEnabled).length
  const disabledPackages = appManager.allPackages.filter((p) => !p.isEnabled).length
  const isEmpty = !appManager.loading && appManager.packages.length === 0
  const hasSearch = appManager.searchTerm.trim().length > 0
  const mode = debloater.activeMode
  const activeError = mode === 'packages' ? appManager.error : debloater.error

  const headerSubtitle = (() => {
    if (mode === 'debloater') {
      const counts = debloater.scanResult?.counts
      const deviceLabel = [debloater.scanResult?.deviceBrand, debloater.scanResult?.deviceModel]
        .filter(Boolean)
        .join(' ')
      if (counts) {
        const countsText = tr('apps.debloaterCounts', {
          total: counts.total,
          safe: counts.safe,
          caution: counts.caution,
        })
        return deviceLabel ? `${countsText} · ${deviceLabel}` : countsText
      }
      return tr('apps.debloaterSubtitle')
    }
    if (mode === 'restore') {
      return debloater.restorableCount > 0
        ? tr('apps.restoreCountSubtitle', { count: debloater.restorableCount })
        : tr('apps.restoreSubtitle')
    }
    return totalPackages > 0
      ? tr('apps.packagesCounts', {
          total: totalPackages,
          enabled: enabledPackages,
          disabled: disabledPackages,
        })
      : tr('apps.packagesSubtitle')
  })()

  const confirm = (
    title: string,
    description: string,
    confirmLabel: string,
    variant: 'default' | 'destructive',
    onConfirm: () => void,
  ) => setConfirmAction({ title, description, confirmLabel, variant, onConfirm })

  const tableHandlers = {
    selectedPackages: appManager.selectedPackages,
    busyPackageName: appManager.busyPackageName,
    loading: appManager.loading,
    detailsCache: appManager.detailsCache,
    onToggleSelect: appManager.togglePackageSelection,
    onToggleAll: appManager.toggleVisibleSelection,
    onPermissions: (name: string) => setPermissionsPackage(name),
    onDetails: (name: string) => setDetailPackage(name),
    onLaunch: appManager.launch,
    onForceStop: (name: string) =>
      confirm(tr('apps.forceStopAppTitle'), tr('apps.forceStopAppDesc', { name }), tr('apps.forceStop'), 'default', () => {
        appManager.forceStop(name)
        setConfirmAction(null)
      }),
    onToggleEnabled: (name: string) => {
      const pkg = appManager.allPackages.find((p) => p.packageName === name)
      if (pkg?.isEnabled) appManager.disableSingle(name)
      else appManager.enableSingle(name)
    },
    onClearData: (name: string) =>
      confirm(tr('apps.clearAppDataTitle'), tr('apps.clearAppDataDesc', { name }), tr('apps.clearData'), 'destructive', () => {
        appManager.clearData(name)
        setConfirmAction(null)
      }),
    onPullApk: appManager.pullApk,
    onUninstall: (name: string) =>
      confirm(tr('apps.uninstallAppTitle'), tr('apps.uninstallAppDesc', { name }), tr('apps.uninstall'), 'destructive', () => {
        appManager.uninstallSingle(name)
        setConfirmAction(null)
      }),
    loadDetails: appManager.loadDetails,
  }

  return (
    <motion.div
      className="dashboard-scale js flex h-full min-h-0 flex-col gap-4 p-5"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Heading level={1} type="display-1" weight="semibold" maxLines={1}>{tr('apps.appsTitle')}</Heading>
          <Text type="body" color="secondary">{headerSubtitle}</Text>
        </div>
        <motion.div
          initial={reduced ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        >
        <HStack gap={2}>
          {mode === 'packages' && (
            <>
              <Button
                label={appManager.installing ? tr('apps.installing') : tr('apps.installApk')}
                icon={appManager.installing
                  ? <IconLoader2 size={18} className="animate-spin motion-reduce:animate-none" />
                  : <IconUpload size={18} stroke={1.75} />}
                variant="secondary"
                isDisabled={appManager.installing}
                onClick={() => setInstallDialogOpen(true)}
              />
              <Button
                label={tr('apps.refresh')}
                icon={<IconRefresh size={18} stroke={1.75} />}
                variant="ghost"
                isIconOnly
                tooltip={tr('apps.refreshPackages')}
                isLoading={appManager.refreshing}
                isDisabled={appManager.refreshing || appManager.installing}
                onClick={() => appManager.fetchPackages(true)}
              />
            </>
          )}
          {mode === 'debloater' && (
            <>
              <Button
                label={tr('apps.catalog')}
                icon={<IconFileCode size={18} stroke={1.75} />}
                variant="secondary"
                onClick={() => setCatalogDialogOpen(true)}
              />
              <Button
                label={tr('apps.rescan')}
                icon={<IconRefresh size={18} stroke={1.75} />}
                variant="ghost"
                isIconOnly
                tooltip={tr('apps.rescanTooltip')}
                isLoading={debloater.scanning}
                isDisabled={debloater.scanning}
                onClick={() => debloater.scan()}
              />
            </>
          )}
          {mode === 'restore' && (
            <Button
              label={tr('apps.refresh')}
              icon={<IconRefresh size={18} stroke={1.75} />}
              variant="ghost"
              isIconOnly
              tooltip={tr('apps.refreshUninstalled')}
              isLoading={debloater.loadingRestorable}
              isDisabled={debloater.loadingRestorable}
              onClick={() => debloater.fetchRestorable()}
            />
          )}
        </HStack>
        </motion.div>
      </div>

      {activeError && (
        <div className="m3-surface px-4 py-3 text-[14px] text-[var(--color-text-error)]">
          {activeError}
        </div>
      )}

      <div className="m3-surface flex flex-wrap items-center gap-2 rounded-3xl px-4 py-2.5">
        <GlassTabs
          aria-label={tr('apps.appsView')}
          size="lg"
          value={mode}
          onValueChange={(v) => debloater.setActiveMode(v as AppsViewMode)}
          options={[
            { value: 'packages', label: tr('apps.packagesTab') },
            { value: 'debloater', label: tr('apps.debloaterTab') },
            { value: 'restore', label: tr('apps.restore') },
          ]}
        />

        <div className="relative min-w-[240px] flex-1">
          <IconSearch
            size={18}
            stroke={1.75}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
          />
          <input
            type="search"
            placeholder={
              mode === 'debloater'
                ? tr('apps.searchCandidatesPlaceholder')
                : mode === 'restore'
                  ? tr('apps.searchUninstalledPlaceholder')
                  : tr('apps.searchPackagesPlaceholder')
            }
            value={
              mode === 'debloater'
                ? debloater.searchTerm
                : mode === 'restore'
                  ? debloater.restoreSearchTerm
                  : appManager.searchTerm
            }
            onChange={(e) => {
              if (mode === 'debloater') debloater.setSearchTerm(e.target.value)
              else if (mode === 'restore') debloater.setRestoreSearchTerm(e.target.value)
              else appManager.setSearchTerm(e.target.value)
            }}
            aria-label={
              mode === 'debloater'
                ? tr('apps.searchCandidates')
                : mode === 'restore'
                  ? tr('apps.searchUninstalled')
                  : tr('apps.searchPackages')
            }
            className="h-11 w-full rounded-full bg-[color-mix(in_srgb,var(--color-background-muted)_88%,black)] pl-10 pr-4 text-[15px] text-[var(--color-text-primary)] outline-none transition-colors placeholder:text-[var(--color-text-secondary)] focus-visible:bg-[color-mix(in_srgb,var(--color-background-muted)_70%,black)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]"
          />
        </div>

        {mode === 'packages' && (
          <>
            <Selector
              label={tr('apps.sourceLabel')}
              isLabelHidden
              value={appManager.filter}
              onChange={(v) => appManager.setFilter(v as PackageFilter)}
              options={SOURCE_TABS.map((tab) => ({ value: tab.value, label: tr(tab.labelKey) }))}
            />
            <Selector
              label={tr('apps.statusLabel')}
              isLabelHidden
              value={appManager.statusFilter}
              onChange={(v) => appManager.setStatusFilter(v as PackageStatusFilter)}
              options={STATUS_TABS.map((tab) => ({ value: tab.value, label: tr(tab.labelKey) }))}
            />
            <Selector
              label={tr('apps.sortOrderLabel')}
              isLabelHidden
              value={appManager.sortOrder}
              onChange={(v) => appManager.setSortOrder(v as PackageSortOrder)}
              options={SORT_OPTIONS.map((tab) => ({ value: tab.value, label: tr(tab.labelKey) }))}
            />
          </>
        )}

        {mode === 'debloater' && (
          <>
            <Selector
              label={tr('apps.vendorLabel')}
              isLabelHidden
              value={debloater.vendorFilter}
              onChange={(v) => debloater.setVendorFilter(v as DebloatVendorFilter)}
              options={VENDOR_OPTIONS.map((o) => ({ value: o.value, label: tr(o.labelKey) }))}
            />
            <Selector
              label={tr('apps.riskLabel')}
              isLabelHidden
              value={debloater.riskFilter}
              onChange={(v) => debloater.setRiskFilter(v as DebloatRiskFilter)}
              options={RISK_OPTIONS.map((o) => ({ value: o.value, label: tr(o.labelKey) }))}
            />
            <Selector
              label={tr('apps.typeLabel')}
              isLabelHidden
              value={debloater.typeFilter}
              onChange={(v) => debloater.setTypeFilter(v as DebloatTypeFilter)}
              options={TYPE_OPTIONS.map((o) => ({ value: o.value, label: tr(o.labelKey) }))}
            />
          </>
        )}

        {mode === 'restore' && (
          <Selector
            label={tr('apps.restoreFilterLabel')}
            isLabelHidden
            value={debloater.restoreCatalogOnly ? 'catalog' : 'all'}
            onChange={(v) => debloater.setRestoreCatalogOnly(v === 'catalog')}
            options={RESTORE_FILTER_OPTIONS.map((o) => ({ value: o.value, label: tr(o.labelKey) }))}
          />
        )}
      </div>

      {mode === 'packages' && (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto scroll-pad">
            {isEmpty ? (
              hasSearch ? <NoSearchResultsState term={appManager.searchTerm} /> : <NoPackagesState filter={appManager.filter} />
            ) : (
              <PackageTable packages={appManager.packages} {...tableHandlers} />
            )}
          </div>

          <BatchBar
            count={appManager.selectedPackages.length}
            busyAction={appManager.busyBatchAction}
            onUninstall={() =>
              confirm(tr('apps.uninstallSelectedTitle'), tr('apps.uninstallSelectedDesc', { count: appManager.selectedPackages.length }), tr('apps.uninstallAll'), 'destructive', () => {
                appManager.uninstallBatch()
                setConfirmAction(null)
              })
            }
            onEnable={appManager.enableBatch}
            onDisable={appManager.disableBatch}
            onForceStop={appManager.forceStopBatch}
            onClearData={() =>
              confirm(tr('apps.clearSelectedTitle'), tr('apps.clearSelectedDesc', { count: appManager.selectedPackages.length }), tr('apps.clearAll'), 'destructive', () => {
                appManager.clearDataBatch()
                setConfirmAction(null)
              })
            }
            onExportApk={appManager.exportApkBatch}
            onClear={appManager.clearSelection}
          />
        </>
      )}

      {mode === 'debloater' && (
        <DebloaterView
          items={debloater.filteredCandidates}
          presets={debloater.scanResult?.presets ?? []}
          selectedPackages={debloater.selectedDebloat}
          loading={debloater.scanning}
          busyAction={debloater.executingAction}
          searchTerm={debloater.searchTerm}
          onToggleSelect={debloater.toggleDebloatSelect}
          onToggleAll={debloater.toggleAllDebloat}
          onApplyPreset={debloater.applyPreset}
          onDebloat={() => setDebloatConfirmAction('debloat')}
          onDisable={() => setDebloatConfirmAction('disable')}
          onClearSelection={debloater.clearDebloatSelection}
        />
      )}

      {mode === 'restore' && (
        <RestoreView
          items={debloater.filteredRestorable}
          selectedPackages={debloater.selectedRestore}
          loading={debloater.loadingRestorable}
          busyPackage={debloater.busyRestorePackage}
          busyBatch={debloater.executingAction === 'restore'}
          searchTerm={debloater.restoreSearchTerm}
          onToggleSelect={debloater.toggleRestoreSelect}
          onToggleAll={debloater.toggleAllRestore}
          onRestoreSingle={(pkg) => debloater.executeRestore([pkg])}
          onRestoreBatch={() => debloater.executeRestore(debloater.selectedRestore)}
          onClearSelection={debloater.clearRestoreSelection}
        />
      )}

      <InstallApkDialog
        open={installDialogOpen}
        onOpenChange={(open) => {
          setInstallDialogOpen(open)
          if (!open) setInstallApkPath(undefined)
        }}
        onInstall={async (filePath) => {
          const success = await appManager.installApkFromPath(filePath)
          if (success) setInstallDialogOpen(false)
          return success
        }}
        onSelectFile={async () => selectApkFile()}
        initialFilePath={installApkPath}
      />

      <PackageDetailSheet
        open={detailPackage !== null}
        onOpenChange={(open) => { if (!open) setDetailPackage(null) }}
        packageName={detailPackage ?? ''}
        onFetchDetails={appManager.getDetails}
      />

      <PackagePermissionsDialog
        open={permissionsPackage !== null}
        onOpenChange={(open) => { if (!open) setPermissionsPackage(null) }}
        packageName={permissionsPackage ?? ''}
      />

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title={confirmAction?.title ?? ''}
        description={confirmAction?.description ?? ''}
        variant={confirmAction?.variant}
        confirmLabel={confirmAction?.confirmLabel}
        onConfirm={() => confirmAction?.onConfirm()}
      />

      <DebloaterConfirmDialog
        open={debloatConfirmAction !== null}
        onOpenChange={(open) => { if (!open) setDebloatConfirmAction(null) }}
        action={debloatConfirmAction ?? 'debloat'}
        items={debloater.selectedCandidateItems}
        busy={debloater.executingAction !== null}
        onConfirm={() => {
          if (debloatConfirmAction === 'disable') {
            return debloater.executeDisable()
          }
          return debloater.executeDebloat()
        }}
      />

      <DebloaterCatalogDialog
        open={catalogDialogOpen}
        onOpenChange={setCatalogDialogOpen}
        meta={debloater.catalogMeta}
        onImport={debloater.importCatalog}
        onExportTemplate={debloater.exportTemplate}
        onClearCustom={debloater.clearCatalog}
      />
    </motion.div>
  )
}
