import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import {
  fetchRestaurantSettingsBundle,
  removeSpecialHours,
  saveBrandingSettings,
  saveBusinessProfile,
  saveCustomerMenuSettings,
  saveInventorySettings,
  saveInvoiceSettings,
  saveKitchenSettings,
  saveNotificationSettings,
  saveOnboardingProgress,
  saveOperatingHours,
  saveOrderSettings,
  saveRegionalSettings,
  saveSpecialHours,
  saveStaffSettings,
  saveTaxSettings,
} from '../services/settingsService';

export function useSettingsBundle() {
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();

  return useQuery({
    queryKey: ['settings', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    queryFn: () => fetchRestaurantSettingsBundle(activeRestaurantId!),
    enabled: Boolean(user?.id && activeRestaurantId),
  });
}

export function useSettingsMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { activeRestaurantId } = useTenant();

  const invalidate = async () => {
    await qc.invalidateQueries({
      queryKey: ['settings', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    });
  };

  return {
    saveBusinessProfile: useMutation({
      mutationFn: (args: {
        expectedVersion: number;
        values: Parameters<typeof saveBusinessProfile>[2];
      }) => saveBusinessProfile(activeRestaurantId!, args.expectedVersion, args.values),
      onSuccess: invalidate,
    }),
    saveBranding: useMutation({
      mutationFn: (payload: Parameters<typeof saveBrandingSettings>[1]) =>
        saveBrandingSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveOperatingHours: useMutation({
      mutationFn: (days: Parameters<typeof saveOperatingHours>[1]) =>
        saveOperatingHours(activeRestaurantId!, days),
      onSuccess: invalidate,
    }),
    saveSpecialHours: useMutation({
      mutationFn: (payload: Parameters<typeof saveSpecialHours>[1]) =>
        saveSpecialHours(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    removeSpecialHours: useMutation({
      mutationFn: (id: string) => removeSpecialHours(activeRestaurantId!, id),
      onSuccess: invalidate,
    }),
    saveRegional: useMutation({
      mutationFn: (payload: Parameters<typeof saveRegionalSettings>[1]) =>
        saveRegionalSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveTax: useMutation({
      mutationFn: (payload: Parameters<typeof saveTaxSettings>[1]) =>
        saveTaxSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveInvoice: useMutation({
      mutationFn: (payload: Parameters<typeof saveInvoiceSettings>[1]) =>
        saveInvoiceSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveOrders: useMutation({
      mutationFn: (payload: Parameters<typeof saveOrderSettings>[1]) =>
        saveOrderSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveNotifications: useMutation({
      mutationFn: (payload: Parameters<typeof saveNotificationSettings>[1]) =>
        saveNotificationSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveOnboardingProgress: useMutation({
      mutationFn: (args: { step: number; completed?: boolean }) =>
        saveOnboardingProgress(activeRestaurantId!, args.step, args.completed ?? false),
      onSuccess: invalidate,
    }),
    saveCustomerMenu: useMutation({
      mutationFn: (payload: Parameters<typeof saveCustomerMenuSettings>[1]) =>
        saveCustomerMenuSettings(activeRestaurantId!, payload),
      onSuccess: invalidate,
    }),
    saveKitchenSettings: useMutation({
      mutationFn: (payload: Parameters<typeof saveKitchenSettings>[1]) =>
        saveKitchenSettings(activeRestaurantId!, payload),
      onSuccess: async () => {
        await Promise.all([
          invalidate(),
          qc.invalidateQueries({
            queryKey: ['kitchen-studio', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
          }),
        ]);
      },
    }),
    saveStaffSettings: useMutation({
      mutationFn: (payload: Parameters<typeof saveStaffSettings>[1]) =>
        saveStaffSettings(activeRestaurantId!, payload),
      onSuccess: async () => {
        await Promise.all([
          invalidate(),
          qc.invalidateQueries({
            queryKey: ['staff-command'],
          }),
        ]);
      },
    }),
    saveInventorySettings: useMutation({
      mutationFn: (payload: Parameters<typeof saveInventorySettings>[1]) =>
        saveInventorySettings(activeRestaurantId!, payload),
      onSuccess: async () => {
        await Promise.all([
          invalidate(),
          qc.invalidateQueries({
            queryKey: ['inventory-studio'],
          }),
        ]);
      },
    }),
  };
}
