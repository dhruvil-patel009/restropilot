import { AlertTriangle, MonitorOff, RefreshCw, ShieldAlert } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Button, FoodReadyBoardView, SkeletonLoader, StatusBadge } from '@restropilot/ui';
import { usePublicFoodReadyDisplay } from '../services/publicFoodReadyService';

export function PublicFoodReadyPage() {
  const { token = '' } = useParams<{ token?: string }>();
  const { data, isLoading, isError, refetch, isRealtimeConnected } =
    usePublicFoodReadyDisplay(token);

  if (isLoading) {
    return (
      <div className="orbit-surface mx-auto max-w-5xl space-y-6 p-6">
        <SkeletonLoader lines={3} />
        <div className="grid gap-6 md:grid-cols-2">
          <SkeletonLoader lines={6} />
          <SkeletonLoader lines={6} />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="orbit-surface flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md space-y-4 rounded-3xl border bg-card p-6 text-center shadow-subtle">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" aria-hidden="true" />
          <h1 className="font-heading text-xl font-bold text-foreground">
            Pickup Display Temporarily Offline
          </h1>
          <p className="text-sm text-muted-foreground">
            Check network connectivity on this screen and try reconnecting.
          </p>
          <Button type="button" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry Connection</span>
          </Button>
        </div>
      </div>
    );
  }

  if (data.status !== 'ACTIVE' || !data.restaurant) {
    const isDisabled = data.status === 'DISABLED';
    const isRateLimited = data.status === 'RATE_LIMITED';
    const Icon = isDisabled ? MonitorOff : isRateLimited ? AlertTriangle : ShieldAlert;

    return (
      <div className="orbit-surface flex min-h-screen items-center justify-center p-6">
        <div className="max-w-md space-y-4 rounded-3xl border bg-card p-7 text-center shadow-subtle">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="flex justify-center">
            <StatusBadge
              label={data.status.replace(/_/g, ' ')}
              tone={isDisabled ? 'warning' : 'error'}
              dot={false}
            />
          </div>
          <h1 className="font-heading text-xl font-bold text-foreground">
            {isDisabled
              ? 'Customer Food Ready Display Disabled'
              : isRateLimited
                ? 'Display Polling Rate Limited'
                : 'Invalid or Expired Display Token'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data.message ||
              'Contact restaurant management to enable or regenerate the public pickup display URL.'}
          </p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh Status</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <FoodReadyBoardView
      restaurantName={data.restaurant.publicName}
      logoUrl={data.restaurant.logoUrl}
      primaryColor={data.restaurant.primaryColor}
      orders={data.orders ?? []}
      isRealtimeConnected={isRealtimeConnected}
      fetchedAt={data.fetchedAt}
      onRefresh={() => void refetch()}
    />
  );
}
