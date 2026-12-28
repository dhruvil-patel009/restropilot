import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, useTenant } from '@restropilot/auth';
import {
  fetchAutomationRules,
  fetchCommunicationSettings,
  fetchDeliveryMonitoring,
  fetchNotificationInbox,
  fetchNotificationTemplates,
  fetchScheduledReports,
  fetchUserNotificationPreferences,
  saveCommunicationSettings,
  saveUserNotificationPreferences,
  subscribeToRestaurantNotifications,
  type TenantCommunicationSettings,
  type UserNotificationPreferences,
} from '../services/notificationService';

export function useNotificationInbox(options: { category?: string; unreadOnly?: boolean; archived?: boolean } = {}) {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();

  React.useEffect(() => {
    if (!activeRestaurantId) return;
    return subscribeToRestaurantNotifications(activeRestaurantId, () => {
      void queryClient.invalidateQueries({ queryKey: ['notif-inbox', activeRestaurantId] });
    });
  }, [activeRestaurantId, queryClient]);

  return useQuery({
    queryKey: ['notif-inbox', activeRestaurantId, options],
    queryFn: () => fetchNotificationInbox(activeRestaurantId!, options),
    enabled: Boolean(activeRestaurantId),
    staleTime: 30_000,
  });
}

export function useNotificationTemplatesData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['notif-templates', activeRestaurantId],
    queryFn: () => fetchNotificationTemplates(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function useAutomationRulesData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['notif-rules', activeRestaurantId],
    queryFn: () => fetchAutomationRules(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function useScheduledReportsData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['notif-schedules', activeRestaurantId],
    queryFn: () => fetchScheduledReports(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function useDeliveryMonitoringData() {
  const { activeRestaurantId } = useTenant();
  return useQuery({
    queryKey: ['notif-delivery', activeRestaurantId],
    queryFn: () => fetchDeliveryMonitoring(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });
}

export function useUserNotificationPrefsData() {
  const { activeRestaurantId } = useTenant();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notif-user-prefs', activeRestaurantId, user?.id],
    queryFn: () => fetchUserNotificationPreferences(activeRestaurantId!, user!.id),
    enabled: Boolean(activeRestaurantId && user?.id),
  });

  const mutation = useMutation({
    mutationFn: (prefs: UserNotificationPreferences) =>
      saveUserNotificationPreferences(activeRestaurantId!, user!.id, prefs),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notif-user-prefs', activeRestaurantId, user?.id] });
    },
  });

  return { query, mutation };
}

export function useCommunicationSettingsData() {
  const { activeRestaurantId } = useTenant();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notif-comm-settings', activeRestaurantId],
    queryFn: () => fetchCommunicationSettings(activeRestaurantId!),
    enabled: Boolean(activeRestaurantId),
  });

  const mutation = useMutation({
    mutationFn: (settings: TenantCommunicationSettings) =>
      saveCommunicationSettings(activeRestaurantId!, settings),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notif-comm-settings', activeRestaurantId] });
    },
  });

  return { query, mutation };
}
