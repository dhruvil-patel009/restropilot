import * as React from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import type { InventoryBatchRecord } from '@restropilot/types';
import {
  BatchExpiryCard,
  BentoCard,
  Button,
  EmptyState,
  ErrorState,
  SearchInput,
  SkeletonLoader,
  StatCard,
  Toast,
} from '@restropilot/ui';
import {
  useInventoryCommandBundle,
  useInventoryMutations,
} from '../../hooks/useInventoryData';
import { InventoryStudioHeader } from '../../components/inventory/InventoryStudioHeader';
import { SelectControl } from '../../components/inventory/LabeledInput';

export interface BatchesExpiryPageProps {
  restaurantName: string;
  currency: string;
}

export function BatchesExpiryPage({
  restaurantName,
  currency,
}: BatchesExpiryPageProps) {
  const permissions = usePermissions();
  const canManage =
    hasPermission(permissions, 'inventory.adjust') ||
    hasPermission(permissions, 'inventory.manage');

  const { data: bundle, isLoading, error, refetch, realtimeState } =
    useInventoryCommandBundle();
  const mutations = useInventoryMutations();

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [locationFilter, setLocationFilter] = React.useState('ALL');
  const [toast, setToast] = React.useState<{
    title: string;
    description?: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Batches & FEFO Expiry Control"
          description="Monitor lot numbers, FEFO consumption order, expiring batches, and quarantine locks."
          realtimeState={realtimeState}
        />
        <SkeletonLoader className="h-72 w-full" />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="space-y-6">
        <InventoryStudioHeader
          restaurantName={restaurantName}
          title="Batches & FEFO Expiry Control"
          description="Monitor lot numbers, FEFO consumption order, expiring batches, and quarantine locks."
          realtimeState={realtimeState}
        />
        <ErrorState
          title="Failed to load batches"
          description={error instanceof Error ? error.message : 'Unable to reach Supabase.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const itemsById = new Map(bundle.items.map((i) => [i.id, i]));
  const locsById = new Map(bundle.locations.map((l) => [l.id, l]));

  const activeLots = bundle.batches.filter((b) => b.status === 'AVAILABLE');
  const expiringLots = bundle.batches.filter((b) => b.status === 'EXPIRING_SOON');
  const expiredLots = bundle.batches.filter((b) => b.status === 'EXPIRED');
  const quarantinedLots = bundle.batches.filter((b) => b.status === 'QUARANTINED');

  const filteredBatches = bundle.batches.filter((batch) => {
    if (statusFilter !== 'ALL' && batch.status !== statusFilter) return false;
    if (locationFilter !== 'ALL' && batch.locationId !== locationFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const itemName = itemsById.get(batch.inventoryItemId)?.name ?? '';
      if (!`${batch.batchNumber} ${itemName}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleQuarantineToggle = async (batch: InventoryBatchRecord) => {
    try {
      const nextAction = batch.status === 'QUARANTINED' ? 'RESTORE' : 'QUARANTINE';
      await mutations.quarantineOrRestoreBatch.mutateAsync({
        batchId: batch.id,
        action: nextAction,
      });
      setToast({
        title: nextAction === 'QUARANTINE' ? 'Batch quarantined' : 'Batch restored',
        description: batch.batchNumber,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Batch update failed',
        description: err instanceof Error ? err.message : 'Error',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <InventoryStudioHeader
        restaurantName={restaurantName}
        title="Batches & FEFO Expiry Control"
        description="Expired and quarantined batches are automatically excluded from kitchen recipe deductions."
        realtimeState={realtimeState}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={async () => {
              await mutations.syncBatchStatuses.mutateAsync();
              setToast({ title: 'Batch expiry statuses synced', tone: 'success' });
            }}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Sync Expiry Dates
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard title="Available Lots" value={String(activeLots.length)} accent="available" />
        <StatCard title="Expiring Soon" value={String(expiringLots.length)} accent="ember" />
        <StatCard title="Expired (Blocked)" value={String(expiredLots.length)} accent="ember" />
        <StatCard title="Quarantined" value={String(quarantinedLots.length)} accent="info" />
      </div>

      <BentoCard>
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search batch lot or ingredient…"
            className="w-60"
          />
          <SelectControl
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'AVAILABLE', label: 'Available' },
              { value: 'EXPIRING_SOON', label: 'Expiring Soon' },
              { value: 'EXPIRED', label: 'Expired' },
              { value: 'QUARANTINED', label: 'Quarantined' },
              { value: 'DEPLETED', label: 'Depleted' },
            ]}
          />
          <SelectControl
            value={locationFilter}
            onChange={setLocationFilter}
            options={[
              { value: 'ALL', label: 'All Locations' },
              ...bundle.locations
                .filter((l) => !l.deletedAt)
                .map((l) => ({ value: l.id, label: l.name })),
            ]}
          />
        </div>
      </BentoCard>

      {filteredBatches.length === 0 ? (
        <EmptyState
          title="No matching batches"
          description="Receive a Purchase Order with batch numbers and expiry dates to populate FEFO lots."
          icon={<CalendarClock className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBatches.map((batch) => {
            const item = itemsById.get(batch.inventoryItemId);
            const loc = locsById.get(batch.locationId);
            return (
              <BatchExpiryCard
                key={batch.id}
                batch={batch}
                ingredientName={item?.name ?? 'Ingredient'}
                unitCode={item?.unit ?? 'unit'}
                locationName={loc?.name}
                currency={currency}
                showCosts={bundle.hasSensitiveCostingAccess}
                canManage={canManage}
                onQuarantineToggle={(target) => void handleQuarantineToggle(target)}
              />
            );
          })}
        </div>
      )}

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.description}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
