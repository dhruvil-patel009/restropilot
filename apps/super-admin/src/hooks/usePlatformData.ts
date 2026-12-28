import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RestaurantStatus, SubscriptionStatus } from '@restropilot/types';
import type { RegisterRestaurantInput, SubscriptionPlanFormInput } from '@restropilot/validation';
import {
  fetchInvitationsDirectory,
  fetchPlatformAuditLogs,
  fetchPlatformDashboard,
  fetchRestaurantDetails,
  fetchRestaurantsDirectory,
  fetchSubscriptionPlans,
  fetchSubscriptionsDirectory,
  manageRestaurantStatus,
  manageSubscription,
  registerRestaurant,
  resendInvitation,
  updateRestaurantDetails,
  upsertSubscriptionPlan,
  type DirectoryQueryParams,
} from '../services/platformService';

export function usePlatformDashboard() {
  return useQuery({
    queryKey: ['platform', 'dashboard'],
    queryFn: fetchPlatformDashboard,
  });
}

export function useRestaurantsDirectory(params: DirectoryQueryParams) {
  return useQuery({
    queryKey: ['platform', 'restaurants', params],
    queryFn: () => fetchRestaurantsDirectory(params),
  });
}

export function useRestaurantDetails(restaurantId: string) {
  return useQuery({
    queryKey: ['platform', 'restaurant', restaurantId],
    queryFn: () => fetchRestaurantDetails(restaurantId),
    enabled: Boolean(restaurantId),
  });
}

export function useSubscriptionPlans() {
  return useQuery({
    queryKey: ['platform', 'subscription-plans'],
    queryFn: fetchSubscriptionPlans,
  });
}

export function useSubscriptionsDirectory() {
  return useQuery({
    queryKey: ['platform', 'subscriptions'],
    queryFn: fetchSubscriptionsDirectory,
  });
}

export function useInvitationsDirectory() {
  return useQuery({
    queryKey: ['platform', 'invitations'],
    queryFn: fetchInvitationsDirectory,
  });
}

export function usePlatformAuditLogs() {
  return useQuery({
    queryKey: ['platform', 'audit-logs'],
    queryFn: fetchPlatformAuditLogs,
  });
}

export function usePlatformMutations() {
  const qc = useQueryClient();

  const invalidatePlatform = async () => {
    await qc.invalidateQueries({ queryKey: ['platform'] });
  };

  return {
    registerRestaurant: useMutation({
      mutationFn: (input: RegisterRestaurantInput) => registerRestaurant(input),
      onSuccess: invalidatePlatform,
    }),
    resendInvitation: useMutation({
      mutationFn: (invitationId: string) => resendInvitation(invitationId),
      onSuccess: invalidatePlatform,
    }),
    manageRestaurantStatus: useMutation({
      mutationFn: (args: { restaurantId: string; status: RestaurantStatus; reason?: string }) =>
        manageRestaurantStatus(args.restaurantId, args.status, args.reason),
      onSuccess: invalidatePlatform,
    }),
    manageSubscription: useMutation({
      mutationFn: (args: {
        subscriptionId: string;
        planCode?: string;
        nextStatus?: SubscriptionStatus;
        extendTrialDays?: number;
        reason?: string;
      }) => manageSubscription(args),
      onSuccess: invalidatePlatform,
    }),
    updateRestaurantDetails: useMutation({
      mutationFn: (args: {
        restaurantId: string;
        payload: Parameters<typeof updateRestaurantDetails>[1];
      }) => updateRestaurantDetails(args.restaurantId, args.payload),
      onSuccess: invalidatePlatform,
    }),
    upsertSubscriptionPlan: useMutation({
      mutationFn: (input: SubscriptionPlanFormInput) => upsertSubscriptionPlan(input),
      onSuccess: invalidatePlatform,
    }),
  };
}

export function useSuperAdminPlatformAnalytics() {
  return useQuery({
    queryKey: ['platform', 'analytics-summary'],
    queryFn: () => import('../services/platformService').then((m) => m.fetchSuperAdminPlatformAnalytics()),
    staleTime: 60_000,
  });
}
