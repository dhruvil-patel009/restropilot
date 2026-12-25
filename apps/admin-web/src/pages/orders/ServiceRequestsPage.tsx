import * as React from 'react';
import { Check, CheckCheck, Clock } from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { formatOrderAgeLabel } from '@restropilot/utils';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  ServiceRequestBadge,
  SkeletonLoader,
  Toast,
} from '@restropilot/ui';
import { OrdersStudioHeader } from '../../components/orders/OrdersStudioHeader';
import { useOrderMutations, useOrderStudioBundle } from '../../hooks/useOrderData';

export function ServiceRequestsPage() {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'service_request.manage');
  const { data, isLoading, error, refetch } = useOrderStudioBundle();
  const mutations = useOrderMutations();

  const [filterMode, setFilterMode] = React.useState<'OPEN' | 'ALL'>('OPEN');
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={6} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Service Request Center"
        description={error instanceof Error ? error.message : 'Retry loading.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const openRequests = data.serviceRequests.filter(
    (r) => r.status === 'PENDING' || r.status === 'ACKNOWLEDGED'
  );
  const shown = filterMode === 'OPEN' ? openRequests : data.serviceRequests;

  const updateReq = async (
    requestId: string,
    toStatus: 'ACKNOWLEDGED' | 'RESOLVED' | 'CANCELLED'
  ) => {
    try {
      await mutations.transitionRequest.mutateAsync({ requestId, toStatus });
      setToast({
        title: `Request ${toStatus.toLowerCase()}`,
        desc: 'Customer assistance status updated.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Update failed',
        desc: err instanceof Error ? err.message : 'Could not update request.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-5">
      <OrdersStudioHeader
        restaurantName={data.restaurant.name}
        title="Service Request Center"
        description="Live customer calls for waiter, water, assistance, and bill requests (Day 14 generates final bills)."
        requestsCount={openRequests.length}
      />

      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-lg border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => setFilterMode('OPEN')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              filterMode === 'OPEN' ? 'bg-background shadow-sm' : 'text-muted-foreground'
            }`}
          >
            Open Requests ({openRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('ALL')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
              filterMode === 'ALL' ? 'bg-background shadow-sm' : 'text-muted-foreground'
            }`}
          >
            All History ({data.serviceRequests.length})
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title="All table requests resolved"
          description="Incoming customer assistance, water, waiter, and bill alerts appear here in real time."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((req) => (
            <Card key={req.id}>
              <CardContent className="space-y-3 pt-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-heading text-base font-bold">
                      {req.tableDisplayName} ({req.tableCode})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {req.sessionCode ?? 'Session'} ·{' '}
                      <Clock className="mr-1 inline h-3 w-3" />
                      {formatOrderAgeLabel(req.createdAt)}
                    </p>
                  </div>
                  <ServiceRequestBadge requestType={req.requestType} status={req.status} />
                </div>

                {req.notes ? (
                  <p className="rounded-lg border bg-muted/30 p-2.5 text-xs text-muted-foreground">
                    “{req.notes}”
                  </p>
                ) : null}

                {req.requestType === 'REQUEST_BILL' && req.status !== 'RESOLVED' ? (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Bill requested by guest. Prepare settlement in Day 14 Billing once final check completes.
                  </p>
                ) : null}

                {canManage && (req.status === 'PENDING' || req.status === 'ACKNOWLEDGED') ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {req.status === 'PENDING' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void updateReq(req.id, 'ACKNOWLEDGED')}
                      >
                        <Check className="mr-1 h-3.5 w-3.5" />
                        Acknowledge
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      className="bg-emerald-700 text-white hover:bg-emerald-800"
                      onClick={() => void updateReq(req.id, 'RESOLVED')}
                    >
                      <CheckCheck className="mr-1 h-3.5 w-3.5" />
                      Mark Resolved
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast
            title={toast.title}
            description={toast.desc}
            tone={toast.tone}
            onClose={() => setToast(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
