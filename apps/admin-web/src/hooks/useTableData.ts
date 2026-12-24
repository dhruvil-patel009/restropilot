import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import { useTenant } from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import type { TableStatus } from '@restropilot/types';
import type {
  BulkCreateTablesFormValues,
  DuplicateTableFormValues,
  QrCardSettingsFormValues,
  RestaurantFloorFormValues,
  RestaurantSectionFormValues,
  RestaurantTableFormValues,
} from '@restropilot/validation';
import {
  type SaveFloorLayoutPayload,
  archiveRestaurantFloor,
  archiveRestaurantSection,
  archiveRestaurantTable,
  bulkCreateRestaurantTables,
  bulkGenerateTableQrs,
  bulkUpdateTableStatus,
  duplicateRestaurantTable,
  fetchTableStudioBundle,
  regenerateTableQr,
  reorderRestaurantFloors,
  restoreRestaurantFloor,
  restoreRestaurantSection,
  restoreRestaurantTable,
  saveFloorLayout,
  saveRestaurantFloor,
  saveRestaurantSection,
  saveRestaurantTable,
  seedStarterFloorSetup,
  setTableQrActive,
  updateQrCardSettings,
  updateTableStatus,
} from '../services/tableService';

export const tableStudioKeys = {
  all: ['table-studio'] as const,
  byRestaurant: (restaurantId: string) => ['table-studio', restaurantId] as const,
};

export function useTableStudioBundle() {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();
  const supabaseEnv = getSupabaseEnv(import.meta.env);

  // Synchronize table status updates & floor changes across staff devices cleanly
  React.useEffect(() => {
    if (!activeRestaurantId || !supabaseEnv.isConfigured) {
      return;
    }

    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) {
      return;
    }

    const invalidate = () => {
      void queryClient.invalidateQueries({
        queryKey: tableStudioKeys.byRestaurant(activeRestaurantId),
      });
    };

    const filter = `restaurant_id=eq.${activeRestaurantId}`;
    const channel = client
      .channel(`table-studio-${activeRestaurantId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurant_floors', filter }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurant_sections', filter }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurant_tables', filter }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'table_layouts', filter }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'table_qr_codes', filter }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'table_status_history', filter }, invalidate)
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [activeRestaurantId, queryClient, supabaseEnv]);

  return useQuery({
    queryKey: tableStudioKeys.byRestaurant(activeRestaurantId ?? 'none'),
    queryFn: () => {
      if (!activeRestaurantId) {
        throw new Error('Select a restaurant workspace first.');
      }
      return fetchTableStudioBundle(activeRestaurantId);
    },
    enabled: Boolean(activeRestaurantId) && supabaseEnv.isConfigured,
    staleTime: 20_000,
  });
}

export function useTableMutations() {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();

  const invalidate = () => {
    if (activeRestaurantId) {
      void queryClient.invalidateQueries({
        queryKey: tableStudioKeys.byRestaurant(activeRestaurantId),
      });
    }
  };

  const requireRestaurant = () => {
    if (!activeRestaurantId) {
      throw new Error('No active restaurant workspace selected.');
    }
    return activeRestaurantId;
  };

  return {
    saveFloor: useMutation({
      mutationFn: (values: RestaurantFloorFormValues) =>
        saveRestaurantFloor(requireRestaurant(), values),
      onSuccess: invalidate,
    }),
    reorderFloors: useMutation({
      mutationFn: (floorIds: string[]) =>
        reorderRestaurantFloors(requireRestaurant(), floorIds),
      onSuccess: invalidate,
    }),
    archiveFloor: useMutation({
      mutationFn: (input: { floorId: string; reassignFloorId?: string | null }) =>
        archiveRestaurantFloor(requireRestaurant(), input.floorId, input.reassignFloorId),
      onSuccess: invalidate,
    }),
    restoreFloor: useMutation({
      mutationFn: (floorId: string) =>
        restoreRestaurantFloor(requireRestaurant(), floorId),
      onSuccess: invalidate,
    }),
    saveSection: useMutation({
      mutationFn: (values: RestaurantSectionFormValues) =>
        saveRestaurantSection(requireRestaurant(), values),
      onSuccess: invalidate,
    }),
    archiveSection: useMutation({
      mutationFn: (sectionId: string) =>
        archiveRestaurantSection(requireRestaurant(), sectionId),
      onSuccess: invalidate,
    }),
    restoreSection: useMutation({
      mutationFn: (sectionId: string) =>
        restoreRestaurantSection(requireRestaurant(), sectionId),
      onSuccess: invalidate,
    }),
    saveTable: useMutation({
      mutationFn: (values: RestaurantTableFormValues) =>
        saveRestaurantTable(requireRestaurant(), values),
      onSuccess: invalidate,
    }),
    bulkCreateTables: useMutation({
      mutationFn: (values: BulkCreateTablesFormValues) =>
        bulkCreateRestaurantTables(requireRestaurant(), values),
      onSuccess: invalidate,
    }),
    duplicateTable: useMutation({
      mutationFn: (values: DuplicateTableFormValues) =>
        duplicateRestaurantTable(requireRestaurant(), values),
      onSuccess: invalidate,
    }),
    archiveTable: useMutation({
      mutationFn: (tableId: string) =>
        archiveRestaurantTable(requireRestaurant(), tableId),
      onSuccess: invalidate,
    }),
    restoreTable: useMutation({
      mutationFn: (tableId: string) =>
        restoreRestaurantTable(requireRestaurant(), tableId),
      onSuccess: invalidate,
    }),
    updateStatus: useMutation({
      mutationFn: (input: { tableId: string; newStatus: TableStatus; reason?: string }) =>
        updateTableStatus(requireRestaurant(), input.tableId, input.newStatus, input.reason),
      onSuccess: invalidate,
    }),
    bulkUpdateStatus: useMutation({
      mutationFn: (input: { tableIds: string[]; newStatus: TableStatus; reason?: string }) =>
        bulkUpdateTableStatus(requireRestaurant(), input.tableIds, input.newStatus, input.reason),
      onSuccess: invalidate,
    }),
    saveLayout: useMutation({
      mutationFn: (payload: SaveFloorLayoutPayload) =>
        saveFloorLayout(requireRestaurant(), payload),
      onSuccess: invalidate,
    }),
    regenerateQr: useMutation({
      mutationFn: (input: { tableId: string; reason?: string }) =>
        regenerateTableQr(requireRestaurant(), input.tableId, input.reason),
      onSuccess: invalidate,
    }),
    setQrActive: useMutation({
      mutationFn: (input: { tableId: string; isActive: boolean; reason?: string }) =>
        setTableQrActive(requireRestaurant(), input.tableId, input.isActive, input.reason),
      onSuccess: invalidate,
    }),
    bulkGenerateQrs: useMutation({
      mutationFn: (input: { tableIds: string[] | null; regenerateExisting?: boolean }) =>
        bulkGenerateTableQrs(
          requireRestaurant(),
          input.tableIds,
          Boolean(input.regenerateExisting)
        ),
      onSuccess: invalidate,
    }),
    saveQrCardSettings: useMutation({
      mutationFn: (settings: QrCardSettingsFormValues) =>
        updateQrCardSettings(requireRestaurant(), settings),
      onSuccess: invalidate,
    }),
    seedStarterFloors: useMutation({
      mutationFn: () => seedStarterFloorSetup(requireRestaurant()),
      onSuccess: invalidate,
    }),
  };
}
