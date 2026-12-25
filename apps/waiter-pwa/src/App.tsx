import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, Route, Routes } from 'react-router-dom';
import { createRestroPilotSupabaseClient } from '@restropilot/api-client';
import {
  AccessDeniedPage,
  AuthCallbackPage,
  AuthorizedRoute,
  ForgotPasswordPage,
  LoginPage,
  NoWorkspacePage,
  ProtectedRoute,
  PublicOnlyRoute,
  ResetPasswordPage,
  ROLE_LABELS,
  WorkspaceSelectorPage,
  useAuth,
  useRole,
  useTenant,
  type AuthPortalConfig,
} from '@restropilot/auth';
import { getSupabaseEnv } from '@restropilot/config';
import { BellRing, Check, ClipboardList, Minus, Plus, PlusCircle, Table2, X } from 'lucide-react';
import {
  createClientIdempotencyKey,
  formatCurrencyFromPaise,
  formatOrderAgeMinutes,
  playNewOrderAlertChime,
  validateAndComputeMenuSelectionPrice,
} from '@restropilot/utils';
import {
  BrandLogo,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  OrderTicket,
  ResponsiveModal,
  ServiceRequestBadge,
  SkeletonLoader,
  StatusBadge,
  TableFloorCard,
  ThemePresetSwitcher,
  ThemeToggle,
  Toast,
  UserMenu,
} from '@restropilot/ui';
import {
  fetchWaiterWorkspaceBundle,
  waiterCloseSession,
  waiterOpenSession,
  waiterSubmitManualOrder,
  waiterTransitionOrder,
  waiterTransitionServiceRequest,
  type WaiterWorkspaceBundle,
} from './services/waiterOrderService';

type WaiterTab = 'tables' | 'orders' | 'alerts' | 'quick-order';

interface WaiterQuickLine {
  key: string;
  menuItemId: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  addonIds: string[];
  unitTotalPaise: number;
  quantity: number;
  notes: string;
}

function WaiterWorkspace() {
  const qc = useQueryClient();
  const { user, profile, signOut } = useAuth();
  const { activeMembership, activeRestaurantId } = useTenant();
  const role = useRole();
  const supabaseEnv = getSupabaseEnv(import.meta.env);
  const displayName = profile?.fullName || user?.email?.split('@')[0] || 'Waiter';

  const [tab, setTab] = React.useState<WaiterTab>('tables');
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  // Session open modal
  const [sessionTableId, setSessionTableId] = React.useState<string | null>(null);
  const [guestCount, setGuestCount] = React.useState(2);
  const [sessionPin, setSessionPin] = React.useState('');

  // Reject reason modal
  const [rejectTarget, setRejectTarget] = React.useState<{ id: string; orderNumber: string; version: number } | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');

  // Quick Order state
  const [quickTableId, setQuickTableId] = React.useState('');
  const [quickCatId, setQuickCatId] = React.useState('ALL');
  const [quickLines, setQuickLines] = React.useState<WaiterQuickLine[]>([]);
  const [quickNote, setQuickNote] = React.useState('');
  const [quickIdemKey, setQuickIdemKey] = React.useState(() => createClientIdempotencyKey('wtr'));
  const [customDish, setCustomDish] = React.useState<WaiterWorkspaceBundle['items'][number] | null>(null);
  const [customVarId, setCustomVarId] = React.useState<string | null>(null);
  const [customAddonIds, setCustomAddonIds] = React.useState<string[]>([]);

  const queryKey = React.useMemo(
    () => ['waiter-live', user?.id ?? 'anon', activeRestaurantId ?? 'none'],
    [user?.id, activeRestaurantId]
  );

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchWaiterWorkspaceBundle(activeRestaurantId!),
    enabled: Boolean(supabaseEnv.isConfigured && user?.id && activeRestaurantId),
    refetchInterval: 30_000,
  });

  const seenIdsRef = React.useRef<{ ready: boolean; orders: Set<string>; requests: Set<string> }>({
    ready: false,
    orders: new Set(),
    requests: new Set(),
  });

  React.useEffect(() => {
    if (!data) return;
    const orderSet = new Set(data.orders.map((o) => o.id));
    const reqSet = new Set(data.serviceRequests.map((r) => r.id));

    if (seenIdsRef.current.ready) {
      const hasNew =
        data.orders.some((o) => !seenIdsRef.current.orders.has(o.id) && (o.status === 'PENDING' || o.status === 'READY')) ||
        data.serviceRequests.some((r) => !seenIdsRef.current.requests.has(r.id));
      if (hasNew && data.restaurant.soundEnabled) {
        playNewOrderAlertChime(true);
      }
    }
    seenIdsRef.current = { ready: true, orders: orderSet, requests: reqSet };
  }, [data]);

  React.useEffect(() => {
    if (!activeRestaurantId || !supabaseEnv.isConfigured) return;
    const client = createRestroPilotSupabaseClient(supabaseEnv);
    if (!client) return;

    const refresh = () => {
      void qc.invalidateQueries({ queryKey });
    };

    const channel = client
      .channel(`waiter-live-${activeRestaurantId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${activeRestaurantId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'table_sessions', filter: `restaurant_id=eq.${activeRestaurantId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests', filter: `restaurant_id=eq.${activeRestaurantId}` }, refresh)
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [activeRestaurantId, supabaseEnv, qc, queryKey]);

  React.useEffect(() => {
    if (!quickTableId && data?.tables.length) {
      setQuickTableId(data.tables[0]!.id);
    }
  }, [data?.tables, quickTableId]);

  const invalidate = () => qc.invalidateQueries({ queryKey });

  const openSessMut = useMutation({
    mutationFn: (args: { tableId: string; guests: number; pin?: string }) =>
      waiterOpenSession(activeRestaurantId!, args.tableId, args.guests, args.pin),
    onSuccess: invalidate,
  });
  const closeSessMut = useMutation({
    mutationFn: (args: { sessionId: string; releaseStatus: 'CLEANING' | 'AVAILABLE' }) =>
      waiterCloseSession(activeRestaurantId!, args.sessionId, args.releaseStatus),
    onSuccess: invalidate,
  });
  const orderMut = useMutation({
    mutationFn: (args: { orderId: string; toStatus: 'ACCEPTED' | 'REJECTED' | 'SERVED' | 'READY' | 'PREPARING'; version: number; reason?: string }) =>
      waiterTransitionOrder(activeRestaurantId!, args.orderId, args.toStatus, args.version, args.reason),
    onSuccess: invalidate,
  });
  const reqMut = useMutation({
    mutationFn: (args: { requestId: string; toStatus: 'ACKNOWLEDGED' | 'RESOLVED' }) =>
      waiterTransitionServiceRequest(activeRestaurantId!, args.requestId, args.toStatus),
    onSuccess: invalidate,
  });
  const manualMut = useMutation({
    mutationFn: (payload: Parameters<typeof waiterSubmitManualOrder>[1]) =>
      waiterSubmitManualOrder(activeRestaurantId!, payload),
    onSuccess: invalidate,
  });

  const addonGroupMap = React.useMemo(
    () => new Map((data?.addonGroups ?? []).map((g) => [g.id, g])),
    [data?.addonGroups]
  );

  if (!supabaseEnv.isConfigured) {
    return (
      <div className="min-h-screen bg-background p-6">
        <EmptyState
          title="Waiter PWA requires configured Supabase credentials"
          description="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to connect live table sessions, orders, and alerts."
        />
      </div>
    );
  }

  if (isLoading) return <div className="p-4"><SkeletonLoader lines={8} /></div>;
  if (error || !data) {
    return (
      <div className="p-4">
        <ErrorState
          title="Unable to load Waiter Workspace"
          description={error instanceof Error ? error.message : 'Retry loading.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const pendingQrCount = data.orders.filter((o) => o.status === 'PENDING' || o.status === 'NEW').length;
  const alertsCount = data.serviceRequests.length + data.orders.filter((o) => o.status === 'READY').length;

  const handleTapMenuDish = (item: WaiterWorkspaceBundle['items'][number]) => {
    if (item.variants.length > 0 || item.addonGroupLinks.length > 0) {
      setCustomDish(item);
      setCustomVarId((item.variants.find((v) => v.isDefault) ?? item.variants[0])?.id ?? null);
      setCustomAddonIds([]);
      return;
    }
    const unit = item.promoPricePaise ?? item.basePricePaise;
    const key = `${item.id}::base::`;
    setQuickLines((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { key, menuItemId: item.id, name: item.name, variantId: null, variantName: null, addonIds: [], unitTotalPaise: unit, quantity: 1, notes: '' }];
    });
  };

  return (
    <div className="orbit-surface min-h-screen bg-background pb-24 text-foreground">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-sidebar px-4 py-3.5 text-sidebar-foreground shadow-subtle">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <BrandLogo inverted subtitle={activeMembership?.restaurantName ?? data.restaurant.name} />
          <div className="flex items-center gap-2">
            <UserMenu
              name={displayName}
              email={user?.email}
              roleLabel={role ? ROLE_LABELS[role] : 'Waiter'}
              onSignOut={() => void signOut()}
            />
            <ThemePresetSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-5">
        {tab === 'tables' ? (
          <section className="space-y-4" aria-label="Floor tables and sessions">
            <div className="flex items-center justify-between">
              <h1 className="font-heading text-xl font-bold">Floor Tables ({data.tables.length})</h1>
              <StatusBadge label={`${data.sessions.length} Active Session(s)`} tone="emerald" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.tables.map((t) => {
                const sess = data.sessions.find((s) => s.tableId === t.id);
                return (
                  <div key={t.id} className="space-y-2 rounded-xl border bg-card p-3 shadow-subtle">
                    <TableFloorCard
                      tableCode={t.tableCode}
                      displayName={t.displayName}
                      capacity={t.capacity}
                      status={t.status}
                      guestCount={sess?.guestCount}
                      activeAmount={sess ? formatCurrencyFromPaise(sess.totalPaise, data.restaurant.currency) : undefined}
                      onClick={() => {
                        if (!sess) {
                          setSessionTableId(t.id);
                          setGuestCount(Math.min(t.capacity, 2));
                          setSessionPin('');
                        }
                      }}
                    />
                    <div className="flex items-center justify-between gap-2 text-xs">
                      {sess ? (
                        <>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {sess.sessionCode ?? 'Active'} · {sess.orderCount} order(s)
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void closeSessMut
                                .mutateAsync({ sessionId: sess.id, releaseStatus: 'CLEANING' })
                                .then(() =>
                                  setToast({
                                    title: 'Session closed',
                                    desc: `${t.displayName} marked for cleaning.`,
                                    tone: 'success',
                                  })
                                )
                                .catch((err) =>
                                  setToast({
                                    title: 'Cannot close session',
                                    desc: err instanceof Error ? err.message : 'Open orders remain.',
                                    tone: 'error',
                                  })
                                )
                            }
                          >
                            Close Session
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="text-muted-foreground">{t.floorName ?? 'Dining'}</span>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSessionTableId(t.id);
                              setGuestCount(Math.min(t.capacity, 2));
                              setSessionPin('');
                            }}
                          >
                            Open Session
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {tab === 'orders' ? (
          <section className="space-y-4" aria-label="Live restaurant orders">
            <h1 className="font-heading text-xl font-bold">Live Orders ({data.orders.length})</h1>
            {data.orders.length === 0 ? (
              <EmptyState title="No orders yet" description="QR and manual waiter orders appear here in real time." />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {data.orders
                  .filter((o) => !['REJECTED', 'CANCELLED'].includes(o.status))
                  .slice(0, 24)
                  .map((o) => {
                    const isPending = o.status === 'PENDING' || o.status === 'NEW';
                    const isReady = o.status === 'READY';
                    return (
                      <div key={o.id} className="space-y-2">
                        <OrderTicket
                          orderNumber={o.orderNumber}
                          tableLabel={`${o.tableDisplayName} · ${o.source}`}
                          status={o.status}
                          elapsedMinutes={formatOrderAgeMinutes(o.createdAt)}
                          priority={isReady || isPending ? 'HIGH' : 'NORMAL'}
                          items={o.items.map((it) => ({
                            name: `${it.itemNameSnapshot}${it.variantNameSnapshot ? ` (${it.variantNameSnapshot})` : ''}`,
                            quantity: it.quantity,
                            notes: it.specialInstructions ?? undefined,
                          }))}
                          actionLabel={
                            isPending
                              ? 'Accept QR Order'
                              : isReady
                                ? 'Mark Served'
                                : undefined
                          }
                          onAction={
                            isPending
                              ? () =>
                                  void orderMut.mutateAsync({
                                    orderId: o.id,
                                    toStatus: 'ACCEPTED',
                                    version: o.version,
                                  })
                              : isReady
                                ? () =>
                                    void orderMut.mutateAsync({
                                      orderId: o.id,
                                      toStatus: 'SERVED',
                                      version: o.version,
                                    })
                                : undefined
                          }
                        />
                        {isPending ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full border-red-300 text-red-700"
                            onClick={() => {
                              setRejectReason('');
                              setRejectTarget({ id: o.id, orderNumber: o.orderNumber, version: o.version });
                            }}
                          >
                            <X className="mr-1 h-3.5 w-3.5" />
                            Reject {o.orderNumber}
                          </Button>
                        ) : null}
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        ) : null}

        {tab === 'alerts' ? (
          <section className="space-y-4" aria-label="Service requests and ready alerts">
            <h1 className="font-heading text-xl font-bold">Requests & Kitchen Pass</h1>
            {data.serviceRequests.length === 0 && data.orders.filter((o) => o.status === 'READY').length === 0 ? (
              <EmptyState title="All caught up" description="Customer assistance requests and food-ready alerts show here." />
            ) : (
              <div className="space-y-3">
                {data.serviceRequests.map((req) => (
                  <Card key={req.id}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
                      <div className="space-y-1">
                        <p className="font-heading text-sm font-bold">{req.tableDisplayName}</p>
                        <ServiceRequestBadge requestType={req.requestType} status={req.status} />
                        {req.notes ? <p className="text-xs text-muted-foreground">“{req.notes}”</p> : null}
                      </div>
                      <div className="flex gap-2">
                        {req.status === 'PENDING' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void reqMut.mutateAsync({ requestId: req.id, toStatus: 'ACKNOWLEDGED' })}
                          >
                            Acknowledge
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          className="bg-emerald-700 text-white"
                          onClick={() => void reqMut.mutateAsync({ requestId: req.id, toStatus: 'RESOLVED' })}
                        >
                          Resolve
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {data.orders
                  .filter((o) => o.status === 'READY')
                  .map((o) => (
                    <Card key={o.id} className="border-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/30">
                      <CardContent className="flex items-center justify-between gap-3 pt-4">
                        <div>
                          <p className="font-heading text-sm font-bold">
                            Kitchen Ready · {o.orderNumber} ({o.tableDisplayName})
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {o.items.map((i) => `${i.quantity}x ${i.itemNameSnapshot}`).join(', ')}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() =>
                            void orderMut.mutateAsync({
                              orderId: o.id,
                              toStatus: 'SERVED',
                              version: o.version,
                            })
                          }
                        >
                          Serve
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </section>
        ) : null}

        {tab === 'quick-order' ? (
          <section className="space-y-4" aria-label="Quick manual waiter order">
            <h1 className="font-heading text-xl font-bold">Quick Waiter Order</h1>
            <Card>
              <CardContent className="space-y-3 pt-4">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold">Table</label>
                    <select
                      value={quickTableId}
                      onChange={(e) => setQuickTableId(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"
                    >
                      {data.tables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.displayName} ({t.tableCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Category</label>
                    <select
                      value={quickCatId}
                      onChange={(e) => setQuickCatId(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"
                    >
                      <option value="ALL">All Categories</option>
                      {data.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {data.items
                    .filter((i) => quickCatId === 'ALL' || i.categoryId === quickCatId)
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleTapMenuDish(item)}
                        className="flex items-center justify-between rounded-xl border bg-background px-3 py-2.5 text-left text-sm hover:border-primary"
                      >
                        <span className="font-semibold">{item.name}</span>
                        <span className="text-xs font-bold text-emerald-700">
                          {formatCurrencyFromPaise(
                            item.variants[0]?.pricePaise ?? item.promoPricePaise ?? item.basePricePaise,
                            data.restaurant.currency
                          )}
                        </span>
                      </button>
                    ))}
                </div>

                {quickLines.length > 0 ? (
                  <Card className="bg-muted/30">
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm">Order Ticket ({quickLines.length})</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {quickLines.map((l) => (
                        <div key={l.key} className="flex items-center justify-between text-xs">
                          <span className="font-semibold">
                            {l.name} {l.variantName ? `(${l.variantName})` : ''}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setQuickLines((p) =>
                                  p
                                    .map((x) => (x.key === l.key ? { ...x, quantity: x.quantity - 1 } : x))
                                    .filter((x) => x.quantity > 0)
                                )
                              }
                              className="rounded border p-1"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="font-bold">{l.quantity}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setQuickLines((p) =>
                                  p.map((x) => (x.key === l.key ? { ...x, quantity: x.quantity + 1 } : x))
                                )
                              }
                              className="rounded border p-1"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <input
                        value={quickNote}
                        onChange={(e) => setQuickNote(e.target.value)}
                        placeholder="Kitchen instructions..."
                        className="h-9 w-full rounded-md border bg-background px-3 text-sm"
                      />

                      <Button
                        size="lg"
                        className="h-12 w-full bg-emeraldDeep text-white"
                        disabled={manualMut.isPending}
                        onClick={() => {
                          const sess = data.sessions.find((s) => s.tableId === quickTableId);
                          void manualMut
                            .mutateAsync({
                              tableId: quickTableId,
                              sessionId: sess?.id ?? null,
                              guestCount: sess?.guestCount ?? 2,
                              items: quickLines.map((l) => ({
                                menuItemId: l.menuItemId,
                                variantId: l.variantId,
                                addonIds: l.addonIds,
                                quantity: l.quantity,
                                specialInstructions: l.notes,
                              })),
                              customerInstructions: quickNote,
                              staffNotes: '',
                              idempotencyKey: quickIdemKey,
                            })
                            .then(() => {
                              setQuickLines([]);
                              setQuickNote('');
                              setQuickIdemKey(createClientIdempotencyKey('wtr'));
                              setTab('orders');
                              setToast({
                                title: 'Waiter order placed',
                                desc: 'Sent to Accepted queue cleanly.',
                                tone: 'success',
                              });
                            })
                            .catch((err) =>
                              setToast({
                                title: 'Order failed',
                                desc: err instanceof Error ? err.message : 'Check table/items.',
                                tone: 'error',
                              })
                            );
                        }}
                      >
                        <Check className="mr-1.5 h-4 w-4" />
                        {manualMut.isPending ? 'Sending...' : 'Place Table Order'}
                      </Button>
                    </CardContent>
                  </Card>
                ) : null}
              </CardContent>
            </Card>
          </section>
        ) : null}
      </main>

      {/* Open Table Session Modal */}
      <ResponsiveModal
        open={Boolean(sessionTableId)}
        onClose={() => setSessionTableId(null)}
        title="Open Dining Session"
        description="Activates table seating and optionally locks QR joining with a guest PIN."
      >
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!sessionTableId) return;
            void openSessMut
              .mutateAsync({ tableId: sessionTableId, guests: guestCount, pin: sessionPin })
              .then(() => {
                setSessionTableId(null);
                setToast({
                  title: 'Dining session opened',
                  desc: 'Guests can now order via table QR (per policy).',
                  tone: 'success',
                });
              })
              .catch((err) =>
                setToast({
                  title: 'Error opening session',
                  desc: err instanceof Error ? err.message : 'Failed.',
                  tone: 'error',
                })
              );
          }}
        >
          <div>
            <label className="text-xs font-semibold">Guest Count</label>
            <input
              type="number"
              min={1}
              max={40}
              value={guestCount}
              onChange={(e) => setGuestCount(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Table PIN (Optional 4-6 digits)</label>
            <input
              value={sessionPin}
              onChange={(e) => setSessionPin(e.target.value)}
              placeholder="e.g. 1234"
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSessionTableId(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={openSessMut.isPending}>
              Activate Session
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Reject Reason Modal */}
      <ResponsiveModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.orderNumber ?? ''}`}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rejectTarget || rejectReason.trim().length < 3) return;
            void orderMut
              .mutateAsync({
                orderId: rejectTarget.id,
                toStatus: 'REJECTED',
                version: rejectTarget.version,
                reason: rejectReason.trim(),
              })
              .then(() => {
                setRejectTarget(null);
                setToast({ title: 'Order rejected', desc: 'Customer notified live.', tone: 'info' });
              });
          }}
        >
          <input
            required
            minLength={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting order..."
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
              Back
            </Button>
            <Button type="submit" variant="destructive">
              Confirm Reject
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Variant / Add-on Modal for Quick Order */}
      <ResponsiveModal
        open={Boolean(customDish)}
        onClose={() => setCustomDish(null)}
        title={customDish?.name ?? 'Customize'}
      >
        {customDish ? (
          <div className="space-y-4">
            {customDish.variants.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold">Portion</p>
                <div className="grid grid-cols-2 gap-2">
                  {customDish.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setCustomVarId(v.id)}
                      className={`rounded-lg border p-2 text-xs font-semibold ${
                        customVarId === v.id ? 'border-emerald-700 bg-emerald-50 text-emerald-950' : ''
                      }`}
                    >
                      {v.name} · {formatCurrencyFromPaise(v.pricePaise, data.restaurant.currency)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {customDish.addonGroupLinks.map((lnk) => {
              const g = addonGroupMap.get(lnk.addonGroupId);
              if (!g) return null;
              return (
                <div key={g.id} className="space-y-1.5">
                  <p className="text-xs font-bold">{g.name}</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {g.addons.map((a) => {
                      const active = customAddonIds.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            setCustomAddonIds((prev) =>
                              active ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                            )
                          }
                          className={`rounded-lg border p-2 text-xs ${
                            active ? 'border-emerald-700 bg-emerald-50 text-emerald-950' : ''
                          }`}
                        >
                          {a.name} (+{formatCurrencyFromPaise(a.pricePaise, data.restaurant.currency)})
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <Button
              className="w-full"
              onClick={() => {
                const selectedVar = customDish.variants.find((v) => v.id === customVarId) ?? null;
                const groups = customDish.addonGroupLinks
                  .map((l) => addonGroupMap.get(l.addonGroupId))
                  .filter((g): g is NonNullable<typeof g> => Boolean(g));
                const check = validateAndComputeMenuSelectionPrice({
                  basePricePaise: customDish.basePricePaise,
                  promoPricePaise: customDish.promoPricePaise,
                  selectedVariantPricePaise: selectedVar?.pricePaise ?? null,
                  addonPricesPaise: groups.flatMap((g) => g.addons.map((a) => ({ id: a.id, pricePaise: a.pricePaise }))),
                  groupRules: groups.map((g) => ({
                    id: g.id,
                    name: g.name,
                    isRequired: g.isRequired,
                    minSelections: g.minSelections,
                    maxSelections: g.maxSelections,
                    addonIds: g.addons.map((a) => a.id),
                  })),
                  selectedAddonIds: customAddonIds,
                });
                if (!check.valid) {
                  setToast({ title: 'Check selection', desc: check.errors[0] ?? 'Missing required add-on.', tone: 'error' });
                  return;
                }
                const key = `${customDish.id}::${customVarId ?? 'base'}::${[...customAddonIds].sort().join(',')}`;
                setQuickLines((prev) => {
                  const idx = prev.findIndex((l) => l.key === key);
                  if (idx >= 0) return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
                  return [
                    ...prev,
                    {
                      key,
                      menuItemId: customDish.id,
                      name: customDish.name,
                      variantId: customVarId,
                      variantName: selectedVar?.name ?? null,
                      addonIds: [...customAddonIds].sort(),
                      unitTotalPaise: check.totalPricePaise,
                      quantity: 1,
                      notes: '',
                    },
                  ];
                });
                setCustomDish(null);
              }}
            >
              Add to Ticket
            </Button>
          </div>
        ) : null}
      </ResponsiveModal>

      <nav
        aria-label="Waiter bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-2 py-2 backdrop-blur-sm"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-4 gap-1">
          {[
            { id: 'tables' as const, label: 'Tables', icon: Table2, count: 0 },
            { id: 'orders' as const, label: 'Orders', icon: ClipboardList, count: pendingQrCount },
            { id: 'alerts' as const, label: 'Alerts', icon: BellRing, count: alertsCount },
            { id: 'quick-order' as const, label: 'Quick Order', icon: PlusCircle, count: quickLines.length },
          ].map(({ id, label, icon: Icon, count }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
                {count > 0 ? (
                  <span className="absolute right-3 top-1 rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-950">
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {toast ? (
        <div className="fixed bottom-20 right-4 z-50">
          <Toast title={toast.title} description={toast.desc} tone={toast.tone} onClose={() => setToast(null)} />
        </div>
      ) : null}
    </div>
  );
}

const WAITER_PORTAL: AuthPortalConfig = {
  variant: 'waiter',
  portalLabel: 'Waiter Workspace',
  welcomeHeading: 'Waiter Sign In',
  welcomeDescription: 'Sign in to view assigned tables, active orders, and service alerts.',
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnlyRoute><LoginPage portal={WAITER_PORTAL} /></PublicOnlyRoute>} />
      <Route path="/forgot-password" element={<PublicOnlyRoute><ForgotPasswordPage portal={WAITER_PORTAL} /></PublicOnlyRoute>} />
      <Route path="/reset-password" element={<ResetPasswordPage portal={WAITER_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={WAITER_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={WAITER_PORTAL} />} />
      <Route path="/select-workspace" element={<ProtectedRoute><WorkspaceSelectorPage portal={WAITER_PORTAL} /></ProtectedRoute>} />
      <Route path="/no-workspace" element={<ProtectedRoute><NoWorkspacePage portal={WAITER_PORTAL} /></ProtectedRoute>} />
      <Route path="/dashboard" element={<AuthorizedRoute allowedRoles={['WAITER']}><WaiterWorkspace /></AuthorizedRoute>} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
