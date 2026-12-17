import * as React from 'react';
import { Mail } from 'lucide-react';
import {
  Breadcrumb,
  Button,
  DataTable,
  ErrorState,
  PageHeader,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { useInvitationsDirectory, usePlatformMutations } from '../hooks/usePlatformData';

export function InvitationsPage() {
  const { data, isLoading, error, refetch } = useInvitationsDirectory();
  const { resendInvitation } = usePlatformMutations();
  const [toast, setToast] = React.useState<{ title: string; desc: string; tone: 'success' | 'error' } | null>(null);

  const handleResend = async (id: string) => {
    try {
      const res = await resendInvitation.mutateAsync(id);
      setToast({
        title: res.deliveryStatus === 'SENT' ? 'Invitation resent' : 'Delivery failed',
        desc: res.deliveryError ?? 'Invitation dispatch updated.',
        tone: res.deliveryStatus === 'SENT' ? 'success' : 'error',
      });
    } catch (err) {
      setToast({
        title: 'Resend blocked',
        desc: err instanceof Error ? err.message : 'Unable to resend invitation.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform' }, { label: 'Invitations' }]} />
      <PageHeader title="Administrator Invitations" description="Track invitation delivery, acceptance, and rate-limited retries." />

      {isLoading ? (
        <SkeletonLoader lines={5} />
      ) : error ? (
        <ErrorState description={error instanceof Error ? error.message : 'Unable to load invitations.'} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          rows={data ?? []}
          rowKey={(r) => r.id}
          emptyMessage="No invitations found."
          columns={[
            {
              key: 'restaurant',
              header: 'Restaurant',
              render: (r) => (r.restaurants as { name?: string } | null)?.name ?? r.restaurant_id,
            },
            {
              key: 'recipient',
              header: 'Recipient',
              render: (r) => (
                <div>
                  <p className="font-semibold">{r.recipient_name}</p>
                  <p className="text-xs text-muted-foreground">{r.email}</p>
                </div>
              ),
            },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge label={r.status} tone={r.status === 'ACCEPTED' ? 'success' : 'warning'} /> },
            { key: 'delivery', header: 'Delivery', render: (r) => <StatusBadge label={r.delivery_status} tone={r.delivery_status === 'SENT' ? 'success' : r.delivery_status === 'DELIVERY_FAILED' ? 'error' : 'neutral'} dot={false} /> },
            { key: 'attempts', header: 'Attempts', render: (r) => String(r.delivery_attempt_count) },
            {
              key: 'actions',
              header: 'Actions',
              align: 'right',
              render: (r) =>
                r.status === 'PENDING' ? (
                  <Button size="sm" variant="outline" disabled={resendInvitation.isPending} onClick={() => void handleResend(r.id)}>
                    <Mail className="h-3.5 w-3.5" />
                    <span>Resend</span>
                  </Button>
                ) : null,
            },
          ]}
        />
      )}

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title={toast.title} description={toast.desc} tone={toast.tone} onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
