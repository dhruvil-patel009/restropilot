import * as React from 'react';
import { Edit, Mail } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { formatCurrencyFromPaise } from '@restropilot/utils';
import {
  Breadcrumb,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { usePlatformMutations, useRestaurantDetails } from '../hooks/usePlatformData';

type TabId = 'overview' | 'business' | 'admin' | 'subscription' | 'invitations' | 'activity';

export function RestaurantDetailsPage() {
  const { restaurantId = '' } = useParams();
  const [tab, setTab] = React.useState<TabId>('overview');
  const [toast, setToast] = React.useState<string | null>(null);
  const { data, isLoading, error, refetch } = useRestaurantDetails(restaurantId);
  const { resendInvitation } = usePlatformMutations();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl p-4">
        <SkeletonLoader lines={6} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        description={error instanceof Error ? error.message : 'Unable to load restaurant details.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const { restaurant, subscription, subscriptionHistory, invitations, auditLogs } = data;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Breadcrumb items={[{ label: 'Restaurants' }, { label: restaurant.name }]} />

      <PageHeader
        title={restaurant.name}
        description={`${restaurant.slug} · ${restaurant.businessType} · ${restaurant.timezone}`}
        badge={
          <StatusBadge
            label={restaurant.status}
            tone={restaurant.status === 'ACTIVE' ? 'success' : restaurant.status === 'PENDING' ? 'warning' : 'error'}
          />
        }
        actions={
          <Link to={`/restaurants/${restaurant.id}/edit`}>
            <Button variant="outline" size="sm">
              <Edit className="h-3.5 w-3.5" />
              <span>Edit Business Details</span>
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap gap-1.5 border-b pb-3" role="tablist" aria-label="Restaurant detail tabs">
        {(
          [
            ['overview', 'Overview'],
            ['business', 'Business details'],
            ['admin', 'Administrator'],
            ['subscription', 'Subscription'],
            ['invitations', 'Invitations'],
            ['activity', 'Activity logs'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === id ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Lifecycle</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs">
              <p>Status: <strong>{restaurant.status}</strong></p>
              <p>Registered: {new Date(restaurant.createdAt).toLocaleDateString()}</p>
              {restaurant.statusReason ? <p>Reason: {restaurant.statusReason}</p> : null}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Subscription</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs">
              <p>Plan: <strong>{subscription?.plan_code ?? 'None'}</strong></p>
              <p>Status: <strong>{subscription?.status ?? '—'}</strong></p>
              {subscription?.current_period_end ? (
                <p>Period End: {new Date(subscription.current_period_end).toLocaleDateString()}</p>
              ) : null}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Privacy Boundary</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Customer PII, orders, invoices, and merchant UPI credentials are hidden from Super Admin views.
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'business' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Business Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div><span className="text-xs text-muted-foreground">Contact</span><p>{restaurant.contactName ?? '—'}</p></div>
            <div><span className="text-xs text-muted-foreground">Email</span><p>{restaurant.contactEmail ?? '—'}</p></div>
            <div><span className="text-xs text-muted-foreground">Phone</span><p>{restaurant.contactPhone ?? '—'}</p></div>
            <div><span className="text-xs text-muted-foreground">GSTIN</span><p>{restaurant.gstin ?? '—'}</p></div>
            <div className="sm:col-span-2">
              <span className="text-xs text-muted-foreground">Address</span>
              <p>{[restaurant.addressLine, restaurant.city, restaurant.state, restaurant.postalCode, restaurant.country].filter(Boolean).join(', ') || '—'}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'admin' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Restaurant Administrator</CardTitle>
            <CardDescription>Onboarding invitation state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {invitations.length === 0 ? (
              <EmptyState title="No administrator invitation" description="No onboarding invitations recorded." />
            ) : (
              invitations.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-semibold">{inv.recipientName} ({inv.email})</p>
                    <p className="text-xs text-muted-foreground">Role: {inv.intendedRole} · Status: {inv.status}</p>
                  </div>
                  <StatusBadge label={inv.deliveryStatus} tone={inv.deliveryStatus === 'SENT' ? 'success' : 'warning'} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {tab === 'subscription' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subscription & History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {subscription ? (
              <div className="rounded-lg border p-3.5 text-sm">
                <p>Plan Snapshot: <strong>{subscription.plan_name_snapshot ?? subscription.plan_code}</strong></p>
                <p>Snapshot Price: {subscription.price_paise_snapshot !== null ? formatCurrencyFromPaise(subscription.price_paise_snapshot) : 'Custom'}</p>
                <p>Limits: {subscription.max_tables_snapshot ?? 'Unlimited'} tables · {subscription.max_staff_snapshot ?? 'Unlimited'} staff</p>
              </div>
            ) : null}
            <div className="space-y-2">
              {subscriptionHistory.map((h) => (
                <div key={h.id} className="flex items-center justify-between rounded border p-2.5">
                  <span>{h.previousPlanCode ?? 'NEW'} → {h.newPlanCode} ({h.newStatus})</span>
                  <span className="text-muted-foreground">{new Date(h.effectiveAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'invitations' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-semibold">{inv.email}</p>
                  <p className="text-muted-foreground">
                    Status: {inv.status} · Delivery: {inv.deliveryStatus} · Attempts: {inv.deliveryAttemptCount}
                  </p>
                  {inv.deliveryError ? <p className="text-destructive">{inv.deliveryError}</p> : null}
                </div>
                {inv.status === 'PENDING' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resendInvitation.isPending}
                    onClick={() =>
                      void resendInvitation.mutateAsync(inv.id).then((r) => setToast(`Resend result: ${r.deliveryStatus}`))
                    }
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Resend</span>
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {tab === 'activity' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Activity Logs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {auditLogs.length === 0 ? (
              <EmptyState title="No audit logs" description="No platform actions recorded yet." />
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between rounded border p-2.5">
                  <span className="font-semibold">{log.action}</span>
                  <span className="text-muted-foreground">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title="Invitation" description={toast} tone="info" onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
