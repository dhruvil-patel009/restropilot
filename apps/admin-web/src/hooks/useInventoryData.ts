import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adjustInventoryStockSignedRpc,
  approveInventoryStockCountRpc,
  archiveOrRestoreInventoryItemRpc,
  createInventoryStockCountRpc,
  createRestroPilotSupabaseClient,
  fetchInventoryCommandBundle,
  quarantineOrRestoreBatchRpc,
  receivePurchaseOrderGoodsRpc,
  recordInventoryWastageRpc,
  recordManualStockMovementRpc,
  retryPendingOrderConsumptionRpc,
  reverseOrderConsumptionRpc,
  syncInventoryBatchStatusesRpc,
  transferInventoryStockRpc,
  updateInventoryAlertStatusRpc,
  updateInventorySettingsRpc,
  upsertInventoryCategoryRpc,
  upsertInventoryItemConversionRpc,
  upsertInventoryItemRpc,
  upsertInventoryLocationRpc,
  upsertInventoryUnitRpc,
  upsertPurchaseOrderRpc,
  upsertRecipeVersionRpc,
  upsertSupplierRpc,
} from '@restropilot/api-client';
import {
  useAuth,
  usePermissions,
  useTenant,
} from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import { hasPermission } from '@restropilot/permissions';
import type { InventoryCommandBundle } from '@restropilot/types';
import { validateInventoryImageFile } from '@restropilot/validation';

const RESTAURANT_ASSETS_BUCKET = 'restaurant-assets';
const SIGNED_URL_EXPIRY_SECONDS = 3600;

function getClient() {
  const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
  if (!client) {
    throw new Error('Supabase client is not configured');
  }
  return client;
}

export type InventoryRealtimeState = 'CONNECTED' | 'RECONNECTING' | 'POLLING';

const INVENTORY_REALTIME_TABLES = [
  'inventory_categories',
  'inventory_units',
  'inventory_locations',
  'inventory_items',
  'inventory_stock_balances',
  'inventory_batches',
  'stock_movements',
  'purchase_orders',
  'goods_receipts',
  'recipes',
  'inventory_stock_counts',
  'inventory_alerts',
  'inventory_settings',
] as const;

export function useInventoryRealtime(restaurantId: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [state, setState] = React.useState<InventoryRealtimeState>('RECONNECTING');

  React.useEffect(() => {
    if (!restaurantId) return;
    const client = createRestroPilotSupabaseClient(getSupabaseEnv(import.meta.env));
    if (!client) return;
    let active = true;
    let invalidateTimer: number | null = null;

    const triggerRefresh = () => {
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      invalidateTimer = window.setTimeout(() => {
        void qc.invalidateQueries({
          queryKey: ['inventory-studio', user?.id ?? 'anon', restaurantId],
        });
      }, 250);
    };

    const channel = client.channel(`inventory-studio-${restaurantId}`);
    for (const table of INVENTORY_REALTIME_TABLES) {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        triggerRefresh
      );
    }

    channel.subscribe((status) => {
      if (!active) return;
      if (status === 'SUBSCRIBED') {
        setState('CONNECTED');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setState('POLLING');
      } else {
        setState('RECONNECTING');
      }
    });

    return () => {
      active = false;
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      void client.removeChannel(channel);
    };
  }, [qc, restaurantId, user?.id]);

  return state;
}

export function useInventoryCommandBundle() {
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();
  const permissions = usePermissions();

  const includeSensitiveCosting = hasPermission(permissions, 'inventory.costing.read');
  const includeSuppliersPurchases =
    hasPermission(permissions, 'inventory.suppliers.manage') ||
    hasPermission(permissions, 'inventory.purchases.manage') ||
    hasPermission(permissions, 'inventory.reports.read');

  const realtimeState = useInventoryRealtime(activeRestaurantId);

  const query = useQuery<InventoryCommandBundle>({
    queryKey: [
      'inventory-studio',
      user?.id ?? 'anon',
      activeRestaurantId ?? 'none',
      includeSensitiveCosting,
      includeSuppliersPurchases,
    ],
    queryFn: () => {
      const client = getClient();
      return fetchInventoryCommandBundle(client, activeRestaurantId!, {
        includeSensitiveCosting,
        includeSuppliersPurchases,
      });
    },
    enabled: Boolean(user?.id && activeRestaurantId),
    refetchInterval: realtimeState === 'POLLING' ? 20_000 : false,
  });

  return {
    ...query,
    realtimeState,
    activeRestaurantId,
  };
}

export function useInventoryImageUrls(paths: Array<string | null | undefined>) {
  const key = Array.from(
    new Set(paths.filter((p): p is string => Boolean(p && p.trim().length > 0)))
  )
    .sort()
    .join('|');

  return useQuery<Record<string, string>>({
    queryKey: ['inventory-signed-urls', key],
    enabled: key.length > 0,
    staleTime: 40 * 60 * 1000,
    queryFn: async () => {
      const unique = key.split('|').filter(Boolean);
      if (unique.length === 0) return {};
      const client = getClient();
      const { data, error } = await client.storage
        .from(RESTAURANT_ASSETS_BUCKET)
        .createSignedUrls(unique, SIGNED_URL_EXPIRY_SECONDS);
      if (error) return {};
      const out: Record<string, string> = {};
      for (const entry of data ?? []) {
        if (entry.path && entry.signedUrl) {
          out[entry.path] = entry.signedUrl;
        }
      }
      return out;
    },
  });
}

export async function uploadInventoryItemImage(
  restaurantId: string,
  file: File,
  previousPath?: string | null
): Promise<string> {
  const validation = validateInventoryImageFile({ type: file.type, size: file.size });
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid ingredient image file');
  }
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'webp';
  const slugPart = file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .slice(0, 32);
  const path = `${restaurantId}/inventory/items/${crypto.randomUUID()}-${slugPart || 'ingredient'}.${ext}`;

  const client = getClient();
  const { error } = await client.storage
    .from(RESTAURANT_ASSETS_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) {
    throw new Error(error.message);
  }

  if (
    previousPath &&
    previousPath !== path &&
    previousPath.startsWith(`${restaurantId}/inventory/items/`)
  ) {
    void client.storage.from(RESTAURANT_ASSETS_BUCKET).remove([previousPath]);
  }

  return path;
}

export async function removeInventoryItemImage(
  restaurantId: string,
  imagePath: string
): Promise<void> {
  if (!imagePath.startsWith(`${restaurantId}/inventory/items/`)) {
    return;
  }
  const client = getClient();
  const { error } = await client.storage
    .from(RESTAURANT_ASSETS_BUCKET)
    .remove([imagePath]);
  if (error) throw new Error(error.message);
}

export function useInventoryMutations() {
  const qc = useQueryClient();
  const { activeRestaurantId } = useTenant();

  const invalidate = async () => {
    await qc.invalidateQueries({ queryKey: ['inventory-studio'] });
  };

  const getClientAndRest = () => {
    if (!activeRestaurantId) {
      throw new Error('No active restaurant selected');
    }
    return {
      client: getClient(),
      restaurantId: activeRestaurantId,
    };
  };

  return {
    upsertCategory: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertInventoryCategoryRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    upsertUnit: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertInventoryUnitRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    upsertItemConversion: useMutation({
      mutationFn: (args: {
        inventoryItemId: string;
        fromUnitId: string;
        toUnitId: string;
        factor: number;
        notes?: string | null;
      }) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertInventoryItemConversionRpc(
          client,
          restaurantId,
          args.inventoryItemId,
          args.fromUnitId,
          args.toUnitId,
          args.factor,
          args.notes
        );
      },
      onSuccess: invalidate,
    }),
    upsertLocation: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertInventoryLocationRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    upsertSupplier: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertSupplierRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    upsertItem: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertInventoryItemRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    archiveOrRestoreItem: useMutation({
      mutationFn: (args: { itemId: string; action: 'ARCHIVE' | 'RESTORE' }) => {
        const { client, restaurantId } = getClientAndRest();
        return archiveOrRestoreInventoryItemRpc(
          client,
          restaurantId,
          args.itemId,
          args.action
        );
      },
      onSuccess: invalidate,
    }),
    recordMovement: useMutation({
      mutationFn: (
        args: Parameters<typeof recordManualStockMovementRpc>[2]
      ) => {
        const { client, restaurantId } = getClientAndRest();
        return recordManualStockMovementRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    adjustStockSigned: useMutation({
      mutationFn: (
        args: Parameters<typeof adjustInventoryStockSignedRpc>[2]
      ) => {
        const { client, restaurantId } = getClientAndRest();
        return adjustInventoryStockSignedRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    transferStock: useMutation({
      mutationFn: (args: Parameters<typeof transferInventoryStockRpc>[2]) => {
        const { client, restaurantId } = getClientAndRest();
        return transferInventoryStockRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    upsertPurchaseOrder: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertPurchaseOrderRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    receivePurchaseOrderGoods: useMutation({
      mutationFn: (
        args: Parameters<typeof receivePurchaseOrderGoodsRpc>[2]
      ) => {
        const { client, restaurantId } = getClientAndRest();
        return receivePurchaseOrderGoodsRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    syncBatchStatuses: useMutation({
      mutationFn: () => {
        const { client, restaurantId } = getClientAndRest();
        return syncInventoryBatchStatusesRpc(client, restaurantId);
      },
      onSuccess: invalidate,
    }),
    quarantineOrRestoreBatch: useMutation({
      mutationFn: (args: {
        batchId: string;
        action: 'QUARANTINE' | 'RESTORE';
      }) => {
        const { client, restaurantId } = getClientAndRest();
        return quarantineOrRestoreBatchRpc(
          client,
          restaurantId,
          args.batchId,
          args.action
        );
      },
      onSuccess: invalidate,
    }),
    upsertRecipeVersion: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return upsertRecipeVersionRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
    reverseOrderConsumption: useMutation({
      mutationFn: (args: Parameters<typeof reverseOrderConsumptionRpc>[2]) => {
        const { client, restaurantId } = getClientAndRest();
        return reverseOrderConsumptionRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    retryPendingOrderConsumption: useMutation({
      mutationFn: (args: { orderId: string; orderItemId: string }) => {
        const { client, restaurantId } = getClientAndRest();
        return retryPendingOrderConsumptionRpc(
          client,
          restaurantId,
          args.orderId,
          args.orderItemId
        );
      },
      onSuccess: invalidate,
    }),
    recordWastage: useMutation({
      mutationFn: (args: Parameters<typeof recordInventoryWastageRpc>[2]) => {
        const { client, restaurantId } = getClientAndRest();
        return recordInventoryWastageRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    createStockCount: useMutation({
      mutationFn: (args: Parameters<typeof createInventoryStockCountRpc>[2]) => {
        const { client, restaurantId } = getClientAndRest();
        return createInventoryStockCountRpc(client, restaurantId, args);
      },
      onSuccess: invalidate,
    }),
    approveStockCount: useMutation({
      mutationFn: (args: {
        stockCountId: string;
        action?: 'SUBMIT' | 'APPROVE' | 'CANCEL';
      }) => {
        const { client, restaurantId } = getClientAndRest();
        return approveInventoryStockCountRpc(
          client,
          restaurantId,
          args.stockCountId,
          args.action ?? 'APPROVE'
        );
      },
      onSuccess: invalidate,
    }),
    updateAlertStatus: useMutation({
      mutationFn: (args: {
        alertId: string;
        status: Parameters<typeof updateInventoryAlertStatusRpc>[3];
      }) => {
        const { client, restaurantId } = getClientAndRest();
        return updateInventoryAlertStatusRpc(
          client,
          restaurantId,
          args.alertId,
          args.status
        );
      },
      onSuccess: invalidate,
    }),
    updateSettings: useMutation({
      mutationFn: (payload: Record<string, unknown>) => {
        const { client, restaurantId } = getClientAndRest();
        return updateInventorySettingsRpc(client, restaurantId, payload);
      },
      onSuccess: invalidate,
    }),
  };
}
