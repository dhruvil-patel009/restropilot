import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import type { MenuItemAvailabilityStatus, MenuTranslationMap } from '@restropilot/types';
import {
  archiveMenuAddonGroup,
  archiveMenuCategory,
  archiveMenuSchedule,
  bulkUpdateMenuItemAvailability,
  duplicateMenuItem,
  fetchMenuStudioBundle,
  reorderMenuCategories,
  restoreMenuCategory,
  saveCategoryDefaultStation,
  saveItemKitchenRoutes,
  saveMenuAddonGroup,
  saveMenuCategory,
  saveMenuCategoryTranslations,
  saveMenuItemFull,
  saveMenuItemTranslations,
  saveMenuSchedule,
  seedStarterCategoriesForRestaurant,
  toggleMenuSchedule,
} from '../services/menuService';

export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function useMenuStudioBundle() {
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();

  return useQuery({
    queryKey: ['menu-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    queryFn: () => fetchMenuStudioBundle(activeRestaurantId!),
    enabled: Boolean(user?.id && activeRestaurantId),
  });
}

export function useMenuMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();

  const invalidate = async () => {
    await qc.invalidateQueries({
      queryKey: ['menu-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    });
  };

  return {
    saveCategory: useMutation({
      mutationFn: (args: {
        values: Parameters<typeof saveMenuCategory>[1];
        previousImagePath?: string | null;
      }) => saveMenuCategory(activeRestaurantId!, args.values, args.previousImagePath),
      onSuccess: invalidate,
    }),
    reorderCategories: useMutation({
      mutationFn: (orders: Parameters<typeof reorderMenuCategories>[1]) =>
        reorderMenuCategories(activeRestaurantId!, orders),
      onSuccess: invalidate,
    }),
    archiveCategory: useMutation({
      mutationFn: (categoryId: string) => archiveMenuCategory(activeRestaurantId!, categoryId),
      onSuccess: invalidate,
    }),
    restoreCategory: useMutation({
      mutationFn: (categoryId: string) => restoreMenuCategory(activeRestaurantId!, categoryId),
      onSuccess: invalidate,
    }),
    saveItem: useMutation({
      mutationFn: (args: {
        values: Parameters<typeof saveMenuItemFull>[1];
        removedImagePaths?: string[];
      }) => saveMenuItemFull(activeRestaurantId!, args.values, args.removedImagePaths),
      onSuccess: invalidate,
    }),
    duplicateItem: useMutation({
      mutationFn: (itemId: string) => duplicateMenuItem(activeRestaurantId!, itemId),
      onSuccess: invalidate,
    }),
    bulkAvailability: useMutation({
      mutationFn: (args: { itemIds: string[]; status: MenuItemAvailabilityStatus }) =>
        bulkUpdateMenuItemAvailability(activeRestaurantId!, args.itemIds, args.status),
      onSuccess: invalidate,
    }),
    saveAddonGroup: useMutation({
      mutationFn: (values: Parameters<typeof saveMenuAddonGroup>[1]) =>
        saveMenuAddonGroup(activeRestaurantId!, values),
      onSuccess: invalidate,
    }),
    archiveAddonGroup: useMutation({
      mutationFn: (groupId: string) => archiveMenuAddonGroup(activeRestaurantId!, groupId),
      onSuccess: invalidate,
    }),
    saveSchedule: useMutation({
      mutationFn: (values: Parameters<typeof saveMenuSchedule>[1]) =>
        saveMenuSchedule(activeRestaurantId!, values),
      onSuccess: invalidate,
    }),
    toggleSchedule: useMutation({
      mutationFn: (args: { scheduleId: string; isEnabled: boolean }) =>
        toggleMenuSchedule(activeRestaurantId!, args.scheduleId, args.isEnabled),
      onSuccess: invalidate,
    }),
    archiveSchedule: useMutation({
      mutationFn: (scheduleId: string) => archiveMenuSchedule(activeRestaurantId!, scheduleId),
      onSuccess: invalidate,
    }),
    seedStarterCategories: useMutation({
      mutationFn: () => seedStarterCategoriesForRestaurant(activeRestaurantId!),
      onSuccess: invalidate,
    }),
    saveItemTranslations: useMutation({
      mutationFn: (args: { itemId: string; translations: MenuTranslationMap }) =>
        saveMenuItemTranslations(activeRestaurantId!, args.itemId, args.translations),
      onSuccess: invalidate,
    }),
    saveCategoryTranslations: useMutation({
      mutationFn: (args: { categoryId: string; translations: MenuTranslationMap }) =>
        saveMenuCategoryTranslations(activeRestaurantId!, args.categoryId, args.translations),
      onSuccess: invalidate,
    }),
    setCategoryStation: useMutation({
      mutationFn: (args: { categoryId: string; stationId: string | null }) =>
        saveCategoryDefaultStation(activeRestaurantId!, args.categoryId, args.stationId),
      onSuccess: async () => {
        await Promise.all([
          invalidate(),
          qc.invalidateQueries({
            queryKey: ['kitchen-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
          }),
        ]);
      },
    }),
    setItemStationRoutes: useMutation({
      mutationFn: (args: {
        menuItemId: string;
        routes: Parameters<typeof saveItemKitchenRoutes>[2];
      }) => saveItemKitchenRoutes(activeRestaurantId!, args.menuItemId, args.routes),
      onSuccess: async () => {
        await Promise.all([
          invalidate(),
          qc.invalidateQueries({
            queryKey: ['kitchen-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
          }),
        ]);
      },
    }),
  };
}
