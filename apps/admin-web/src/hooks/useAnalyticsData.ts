import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import type { AnalyticsSettingsRecord, DashboardWidgetPreference } from '@restropilot/types';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  fetchAnalyticsSettings,
  fetchDashboardPreferences,
  fetchExpenseCategories,
  fetchExpensesList,
  fetchExportJobs,
  fetchPersistedInsights,
  fetchRestaurantAnalyticsSnapshot,
  fetchSavedReports,
  saveAnalyticsSettings,
  saveDashboardPreferences,
  type BiGlobalFilters,
} from '../services/analyticsService';

interface BiFilterContextValue {
  filters: BiGlobalFilters;
  setFilters: React.Dispatch<React.SetStateAction<BiGlobalFilters>>;
  resetFilters: () => void;
}

const DEFAULT_FILTERS: BiGlobalFilters = {
  datePreset: '7d',
  orderType: 'ALL',
  paymentMethod: 'ALL',
};

const BiFilterContext = React.createContext<BiFilterContextValue | undefined>(undefined);

export function BiFilterProvider({ children }: { children: React.ReactNode }) {
  const [filters, setFilters] = React.useState<BiGlobalFilters>(DEFAULT_FILTERS);
  const resetFilters = React.useCallback(() => setFilters(DEFAULT_FILTERS), []);
  const value = React.useMemo(() => ({ filters, setFilters, resetFilters }), [filters, resetFilters]);
  return React.createElement(BiFilterContext.Provider, { value }, children);
}

export function useBiFilters(): BiFilterContextValue {
  const ctx = React.useContext(BiFilterContext);
  if (!ctx) {
    throw new Error('useBiFilters must be used inside BiFilterProvider');
  }
  return ctx;
}

export function useAnalyticsSnapshot() {
  const { activeRestaurantId } = useTenant();
  const { filters } = useBiFilters();

  return useQuery({
    queryKey: ['bi-snapshot', activeRestaurantId, filters],
    queryFn: () => fetchRestaurantAnalyticsSnapshot(activeRestaurantId!, filters),
    enabled: Boolean(activeRestaurantId),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useExpensesData() {
  const { activeRestaurantId } = useTenant();
  const list = useQuery({
    queryKey: ['bi-expenses', activeRestaurantId],
    queryFn: () => fetchExpensesList(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
  const categories = useQuery({
    queryKey: ['bi-expense-categories', activeRestaurantId],
    queryFn: () => fetchExpenseCategories(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
  return { list, categories };
}

export function useSavedReportsData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['bi-saved-reports', activeRestaurantId],
    queryFn: () => fetchSavedReports(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function useExportJobsData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['bi-export-jobs', activeRestaurantId],
    queryFn: () => fetchExportJobs(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function usePersistedInsightsData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['bi-insights', activeRestaurantId],
    queryFn: () => fetchPersistedInsights(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function useAnalyticsSettingsData() {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['bi-settings', activeRestaurantId],
    queryFn: () => fetchAnalyticsSettings(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });

  const mutation = useMutation({
    mutationFn: (next: AnalyticsSettingsRecord) => saveAnalyticsSettings(next),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bi-settings', activeRestaurantId] });
      void queryClient.invalidateQueries({ queryKey: ['bi-snapshot', activeRestaurantId] });
    },
  });

  return { query, mutation };
}

export function useDashboardPreferencesData() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['bi-dashboard-prefs', activeRestaurantId, user?.id],
    queryFn: () => fetchDashboardPreferences(activeRestaurantId!, user!.id),
    enabled: Boolean(activeRestaurantId && user?.id),
  });

  const mutation = useMutation({
    mutationFn: (params: {
      preferredDateRange: BiGlobalFilters['datePreset'];
      preferredChartType: string;
      widgets: DashboardWidgetPreference[];
    }) =>
      saveDashboardPreferences({
        restaurantId: activeRestaurantId!,
        userId: user!.id,
        ...params,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bi-dashboard-prefs', activeRestaurantId, user?.id] });
    },
  });

  return {
    query,
    mutation,
    widgets: query.data?.widgets ?? DEFAULT_DASHBOARD_WIDGETS,
  };
}
