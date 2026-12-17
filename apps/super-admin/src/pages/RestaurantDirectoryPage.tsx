import * as React from 'react';
import { ArrowUpDown, Eye, Mail, PauseCircle, PlayCircle, Plus, Archive } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RestaurantStatus } from '@restropilot/types';
import {
  Breadcrumb,
  Button,
  DataTable,
  ErrorState,
  PageHeader,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { usePlatformMutations, useRestaurantsDirectory } from '../hooks/usePlatformData';
import type { DirectoryRestaurantRow } from '../services/platformService';

export function RestaurantDirectoryPage() {
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('ALL');
  const [planCode, setPlanCode] = React.useState('ALL');
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc');
  const [statusModal, setStatusModal] = React.useState<{
    row: DirectoryRestaurantRow;
    nextStatus: RestaurantStatus;
  } | null>(null);
  const [reason, setReason] = React.useState('');
  const [toast, setToast] = React.useState<{ title: string; desc: string; tone: 'success' | 'error' } | null>(null);

  const pageSize = 10;
  const { data, isLoading, error, refetch } = useRestaurantsDirectory({
    page,
    pageSize,
    search,
    status,
    planCode,
    sortDir,
  });
  const mutations = usePlatformMutations();

  const handleConfirmStatus = async () => {
    if (!statusModal) return;
    try {
      await mutations.manageRestaurantStatus.mutateAsync({
        restaurantId: statusModal.row.id,
        status: statusModal.nextStatus,
        reason: reason.trim() || undefined,
      });
      setToast({
        title: 'Restaurant status updated',
        desc: `${statusModal.row.name} is now ${statusModal.nextStatus}.`,
        tone: 'success',
      });
      setStatusModal(null);
      setReason('');
    } catch (err) {
      setToast({
        title: 'Status update failed',
        desc: err instanceof Error ? err.message : 'Unable to update status.',
        tone: 'error',
      });
    }
  };

  const handleResend = async (row: DirectoryRestaurantRow) => {
    if (!row.invitationId) return;
    try {
      const res = await mutations.resendInvitation.mutateAsync(row.invitationId);
      setToast({
        title: res.deliveryStatus === 'SENT' ? 'Invitation resent' : 'Delivery failed',
        desc: res.deliveryError ?? `Invitation updated (${res.deliveryStatus}).`,
        tone: res.deliveryStatus === 'SENT' ? 'success' : 'error',
      });
    } catch (err) {
      setToast({
        title: 'Resend failed',
        desc: err instanceof Error ? err.message : 'Unable to resend invitation.',
        tone: 'error',
      });
    }
  };

  const totalPages = Math.max(1, Math.ceil((data?.totalCount ?? 0) / pageSize));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumb items={[{ label: 'Platform' }, { label: 'Restaurants' }]} />

      <PageHeader
        title="Restaurant Directory"
        description="Search, filter, and manage registered restaurant tenants."
        actions={
          <Link
            to="/restaurants/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-primary-dark"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Register Restaurant</span>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3.5 shadow-subtle">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search name, slug, or city..."
          aria-label="Search restaurants"
          className="h-9 flex-1 min-w-[200px] rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <select
          aria-label="Filter by restaurant status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border bg-background px-3 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
        <select
          aria-label="Filter by plan"
          value={planCode}
          onChange={(e) => {
            setPlanCode(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border bg-background px-3 text-xs font-semibold"
        >
          <option value="ALL">All Plans</option>
          <option value="STARTER">STARTER</option>
          <option value="PROFESSIONAL">PROFESSIONAL</option>
          <option value="ENTERPRISE">ENTERPRISE</option>
        </select>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
        >
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Date ({sortDir.toUpperCase()})</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="rounded-xl border bg-card p-6">
          <SkeletonLoader lines={5} />
        </div>
      ) : error ? (
        <ErrorState
          description={error instanceof Error ? error.message : 'Unable to load restaurants.'}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <DataTable<DirectoryRestaurantRow>
            rows={data?.rows ?? []}
            rowKey={(r) => r.id}
            emptyMessage="No restaurants matched your filters."
            columns={[
              {
                key: 'name',
                header: 'Restaurant',
                render: (r) => (
                  <div>
                    <Link to={`/restaurants/${r.id}`} className="font-semibold text-foreground hover:text-primary hover:underline">
                      {r.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{r.slug} · {r.businessType} · {r.city}</p>
                  </div>
                ),
              },
              { key: 'admin', header: 'Administrator', render: (r) => <span className="text-xs">{r.adminEmail ?? '—'}</span> },
              { key: 'plan', header: 'Plan', render: (r) => <StatusBadge label={r.planCode} tone="info" dot={false} /> },
              {
                key: 'status',
                header: 'Lifecycle',
                render: (r) => (
                  <StatusBadge
                    label={r.status}
                    tone={r.status === 'ACTIVE' ? 'success' : r.status === 'PENDING' ? 'warning' : 'error'}
                  />
                ),
              },
              {
                key: 'inv',
                header: 'Invitation',
                render: (r) => (
                  <StatusBadge
                    label={r.invitationStatus ?? 'NONE'}
                    tone={r.invitationStatus === 'ACCEPTED' ? 'success' : 'warning'}
                    dot={false}
                  />
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (r) => (
                  <div className="inline-flex items-center gap-1">
                    <Link to={`/restaurants/${r.id}`} title="View details" className="rounded p-1.5 hover:bg-muted">
                      <Eye className="h-4 w-4" />
                    </Link>
                    {r.invitationStatus === 'PENDING' && r.invitationId ? (
                      <button
                        type="button"
                        title="Resend invitation"
                        onClick={() => void handleResend(r)}
                        className="rounded p-1.5 text-primary hover:bg-muted"
                      >
                        <Mail className="h-4 w-4" />
                      </button>
                    ) : null}
                    {r.status !== 'ACTIVE' && r.status !== 'ARCHIVED' ? (
                      <button
                        type="button"
                        title="Activate"
                        onClick={() => setStatusModal({ row: r, nextStatus: 'ACTIVE' })}
                        className="rounded p-1.5 text-emerald-600 hover:bg-muted"
                      >
                        <PlayCircle className="h-4 w-4" />
                      </button>
                    ) : null}
                    {r.status === 'ACTIVE' || r.status === 'PENDING' ? (
                      <button
                        type="button"
                        title="Suspend"
                        onClick={() => setStatusModal({ row: r, nextStatus: 'SUSPENDED' })}
                        className="rounded p-1.5 text-amber-600 hover:bg-muted"
                      >
                        <PauseCircle className="h-4 w-4" />
                      </button>
                    ) : null}
                    {r.status !== 'ARCHIVED' ? (
                      <button
                        type="button"
                        title="Archive"
                        onClick={() => setStatusModal({ row: r, nextStatus: 'ARCHIVED' })}
                        className="rounded p-1.5 text-destructive hover:bg-muted"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {page} of {totalPages} ({data?.totalCount ?? 0} total)
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <ResponsiveModal
        open={Boolean(statusModal)}
        onClose={() => {
          setStatusModal(null);
          setReason('');
        }}
        title={statusModal ? `Set ${statusModal.row.name} to ${statusModal.nextStatus}` : ''}
        description="This updates tenant authorization at the database layer and records an audit log."
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusModal(null)}>
              Cancel
            </Button>
            <Button
              variant={statusModal?.nextStatus === 'ARCHIVED' ? 'destructive' : 'default'}
              disabled={
                mutations.manageRestaurantStatus.isPending ||
                ((statusModal?.nextStatus === 'SUSPENDED' || statusModal?.nextStatus === 'ARCHIVED') &&
                  reason.trim().length < 3)
              }
              onClick={() => void handleConfirmStatus()}
            >
              Confirm {statusModal?.nextStatus}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <label className="block text-xs font-semibold">
            Reason {(statusModal?.nextStatus === 'SUSPENDED' || statusModal?.nextStatus === 'ARCHIVED') ? '(required)' : '(optional)'}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Enter operational or compliance reason..."
            className="w-full rounded-lg border bg-background p-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </ResponsiveModal>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50">
          <Toast title={toast.title} description={toast.desc} tone={toast.tone} onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}
