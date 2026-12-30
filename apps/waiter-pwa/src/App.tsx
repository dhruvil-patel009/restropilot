import * as React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AccessDeniedPage,
  AcceptInvitationPage,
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
import {
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  ChefHat,
  Clock,
  Coffee,
  Globe,
  Home,
  LogIn,
  LogOut,
  Minus,
  Play,
  Plus,
  PlusCircle,
  Table2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  createClientIdempotencyKey,
  formatCurrencyFromPaise,
  formatOrderAgeLabel,
  formatOrderAgeMinutes,
  formatWorkedDuration,
  sortWaiterTablesByAssignment,
  validateAndComputeMenuSelectionPrice,
} from '@restropilot/utils';
import type { StaffAvailabilityStatus, WaiterUiLanguage } from '@restropilot/types';
import {
  BrandLogo,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  FoodDeliveryQueueCard,
  NotificationDrawer,
  OrderTicket,
  ResponsiveModal,
  SearchInput,
  ServiceRequestBadge,
  SkeletonLoader,
  StaffAvailabilityBadge,
  StaffDepartmentBadge,
  StatusBadge,
  TableFloorCard,
  ThemePresetSwitcher,
  ThemeToggle,
  Toast,
  UserMenu,
} from '@restropilot/ui';
import {
  WAITER_MESSAGES,
  loadPersistedWaiterLanguage,
  persistWaiterLanguage,
} from './i18n/messages';
import {
  useWaiterWorkspaceData,
  useWaiterWorkspaceMutations,
} from './hooks/useWaiterWorkspaceData';
import type { WaiterWorkspaceBundle } from './services/waiterOrderService';

type WaiterTab =
  | 'home'
  | 'tables'
  | 'quick-order'
  | 'orders'
  | 'alerts'
  | 'ready'
  | 'shift'
  | 'profile';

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

export function WaiterWorkspace() {
  const { user, profile, signOut } = useAuth();
  const { activeMembership } = useTenant();
  const role = useRole();
  const supabaseEnv = getSupabaseEnv(import.meta.env);
  const displayName = profile?.fullName || user?.email?.split('@')[0] || 'Waiter';

  const [tab, setTab] = React.useState<WaiterTab>('home');
  const [tableViewFilter, setTableViewFilter] = React.useState<'MY' | 'ALL'>('MY');
  const [language, setLanguage] = React.useState<WaiterUiLanguage>(() =>
    loadPersistedWaiterLanguage('en')
  );
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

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
  const [rejectTarget, setRejectTarget] = React.useState<{
    id: string;
    orderNumber: string;
    version: number;
  } | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');

  // Quick Order state
  const [quickTableId, setQuickTableId] = React.useState('');
  const [quickCatId, setQuickCatId] = React.useState('ALL');
  const [quickSearch, setQuickSearch] = React.useState('');
  const [quickLines, setQuickLines] = React.useState<WaiterQuickLine[]>([]);
  const [quickNote, setQuickNote] = React.useState('');
  const [quickIdemKey, setQuickIdemKey] = React.useState(() =>
    createClientIdempotencyKey('wtr')
  );
  const [customDish, setCustomDish] = React.useState<
    WaiterWorkspaceBundle['items'][number] | null
  >(null);
  const [customVarId, setCustomVarId] = React.useState<string | null>(null);
  const [customAddonIds, setCustomAddonIds] = React.useState<string[]>([]);

  const { ordersBundle: data, opsBundle, isLoading, error, realtimeState, refetchAll } =
    useWaiterWorkspaceData(soundEnabled);
  const mutations = useWaiterWorkspaceMutations();

  const t = WAITER_MESSAGES[language] ?? WAITER_MESSAGES.en;

  const handleLanguageChange = (nextLang: WaiterUiLanguage) => {
    setLanguage(nextLang);
    persistWaiterLanguage(nextLang);
  };

  React.useEffect(() => {
    if (!quickTableId && data?.tables.length) {
      const assigned = opsBundle?.assignedTableIds ?? [];
      setQuickTableId(assigned[0] ?? data.tables[0]!.id);
    }
  }, [data?.tables, opsBundle?.assignedTableIds, quickTableId]);

  const addonGroupMap = React.useMemo(
    () => new Map((data?.addonGroups ?? []).map((g) => [g.id, g])),
    [data?.addonGroups]
  );

  if (!supabaseEnv.isConfigured) {
    return (
      <div className="min-h-screen bg-background p-6">
        <EmptyState
          title="Waiter PWA requires configured Supabase credentials"
          description="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local to connect live table assignments, shifts, orders, and alerts."
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-4">
        <SkeletonLoader lines={8} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4">
        <ErrorState
          title="Unable to load Waiter Workspace"
          description={error instanceof Error ? error.message : 'Retry loading workspace.'}
          onRetry={() => void refetchAll()}
        />
      </div>
    );
  }

  const assignedPrimarySet = new Set(opsBundle?.assignedTableIds ?? []);
  const assignedBackupSet = new Set(opsBundle?.backupTableIds ?? []);
  const allAssignedSet = new Set([...assignedPrimarySet, ...assignedBackupSet]);

  const sortedTables = sortWaiterTablesByAssignment(data.tables, allAssignedSet);
  const displayedTables =
    tableViewFilter === 'MY' && allAssignedSet.size > 0
      ? sortedTables.filter((tb) => allAssignedSet.has(tb.id))
      : sortedTables;

  const activeAttendance =
    opsBundle?.myAttendance.find(
      (a) => a.checkOutAt === null && (a.status === 'CHECKED_IN' || a.status === 'ON_BREAK')
    ) ?? null;

  const todayYmd = new Date().toISOString().slice(0, 10);
  const todayShift =
    opsBundle?.myShifts.find((s) => s.shiftDate === todayYmd && s.status !== 'CANCELLED') ??
    null;

  const myProfile = opsBundle?.myProfile ?? null;
  const currentAvailability: StaffAvailabilityStatus =
    myProfile?.availabilityStatus ?? 'AVAILABLE';

  const pendingQrOrders = data.orders.filter(
    (o) => o.status === 'PENDING' || o.status === 'NEW'
  );
  const readyDishes = opsBundle?.readyDeliveryItems ?? [];
  const openRequests = data.serviceRequests.filter(
    (r) =>
      r.status === 'PENDING' || r.status === 'ACKNOWLEDGED' || r.status === 'IN_PROGRESS'
  );
  const prioritizedRequests = [...openRequests].sort((a, b) => {
    const aMine = allAssignedSet.has(a.tableId) || a.assignedStaffId === user?.id ? 0 : 1;
    const bMine = allAssignedSet.has(b.tableId) || b.assignedStaffId === user?.id ? 0 : 1;
    return aMine - bMine;
  });

  const drawerItems = (opsBundle?.notifications ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    timeLabel: formatOrderAgeLabel(n.createdAt),
    isRead: n.isRead,
  }));
  const unreadNotifCount = drawerItems.filter((n) => !n.isRead).length;

  const handleTapMenuDish = (item: WaiterWorkspaceBundle['items'][number]) => {
    if (item.variants.length > 0 || item.addonGroupLinks.length > 0) {
      setCustomDish(item);
      setCustomVarId((item.variants.find((v) => v.isDefault) ?? item.variants[0])?.id ?? null);
      setCustomAddonIds([]);
      return;
    }
    const price = item.promoPricePaise ?? item.basePricePaise;
    const key = `${item.id}::base::`;
    setQuickLines((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          variantId: null,
          variantName: null,
          addonIds: [],
          unitTotalPaise: price,
          quantity: 1,
          notes: '',
        },
      ];
    });
  };

  const quickFilteredItems = data.items.filter((i) => {
    if (i.availabilityStatus !== 'AVAILABLE') return false;
    if (quickCatId !== 'ALL' && i.categoryId !== quickCatId) return false;
    if (quickSearch.trim()) {
      return i.name.toLowerCase().includes(quickSearch.trim().toLowerCase());
    }
    return true;
  });

  const quickTotalPaise = quickLines.reduce(
    (s, l) => s + l.unitTotalPaise * l.quantity,
    0
  );
  const selectedQuickSession =
    data.sessions.find((s) => s.tableId === quickTableId) ?? null;

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b bg-card/95 px-4 py-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandLogo compact />
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-bold">{data.restaurant.name}</p>
              <div className="flex items-center gap-1.5">
                <StatusBadge
                  label={
                    realtimeState === 'CONNECTED'
                      ? t.liveSync
                      : realtimeState === 'RECONNECTING'
                        ? t.reconnecting
                        : t.pollingSync
                  }
                  tone={
                    realtimeState === 'CONNECTED'
                      ? 'emerald'
                      : realtimeState === 'RECONNECTING'
                        ? 'warning'
                        : 'info'
                  }
                  pulse={realtimeState === 'CONNECTED'}
                />
                {myProfile ? (
                  <StaffAvailabilityBadge status={currentAvailability} />
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              aria-label={soundEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
              onClick={() => setSoundEnabled((v) => !v)}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-primary" />
              ) : (
                <VolumeX className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border bg-background hover:bg-muted"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifCount > 0 ? (
                <span className="absolute -right-1 -top-1 rounded-full bg-orbit-ember px-1.5 text-[10px] font-bold text-white">
                  {unreadNotifCount}
                </span>
              ) : null}
            </button>
            <ThemeToggle />
            <UserMenu
              name={myProfile?.displayName ?? displayName}
              email={user?.email}
              roleLabel={
                role
                  ? ROLE_LABELS[role]
                  : (activeMembership?.role ? ROLE_LABELS[activeMembership.role] : 'Waiter')
              }
              onSignOut={() => void signOut()}
            />
          </div>
        </div>

        {/* Fast Horizontal Shortcuts Strip */}
        <div className="mx-auto mt-2 flex max-w-3xl gap-1.5 overflow-x-auto pb-0.5">
          {[
            { id: 'home' as const, label: t.homeTab },
            { id: 'tables' as const, label: `${t.tablesTab} (${allAssignedSet.size || data.tables.length})` },
            { id: 'orders' as const, label: `${t.activeOrders} (${data.orders.length})` },
            { id: 'alerts' as const, label: `${t.requestsTab} (${openRequests.length})` },
            { id: 'ready' as const, label: `${t.readyTab} (${readyDishes.length})` },
            { id: 'shift' as const, label: t.shiftTab },
            { id: 'profile' as const, label: t.profileTab },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setTab(pill.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                tab === pill.id
                  ? 'bg-primary text-primary-foreground'
                  : 'border bg-background/80 text-muted-foreground hover:text-foreground'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 p-4">
        {/* WAITER HOME */}
        {tab === 'home' ? (
          <div className="space-y-4">
            <Card className="border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="font-heading text-lg">
                      {myProfile?.displayName ?? displayName}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {myProfile?.employeeCode ?? 'WAIT-STAFF'} ·{' '}
                      {todayShift
                        ? `${t.currentShift}: ${todayShift.shiftName ?? 'Shift'} (${todayShift.startTime?.slice(0, 5) ?? ''}–${todayShift.endTime?.slice(0, 5) ?? ''})`
                        : t.noShiftToday}
                    </p>
                  </div>
                  {myProfile ? (
                    <StaffDepartmentBadge department={myProfile.department} />
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Availability Switcher */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Availability
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(
                      [
                        { val: 'AVAILABLE', label: t.available },
                        { val: 'BUSY', label: t.busy },
                        { val: 'ON_BREAK', label: t.onBreak },
                        { val: 'OFF_DUTY', label: t.offDuty },
                      ] as const
                    ).map((opt) => (
                      <Button
                        key={opt.val}
                        size="sm"
                        className="min-h-11"
                        variant={currentAvailability === opt.val ? 'default' : 'outline'}
                        disabled={
                          opsBundle?.staffSettings.allowWaiterSelfAvailability === false ||
                          mutations.updateAvailability.isPending
                        }
                        onClick={() =>
                          void mutations.updateAvailability
                            .mutateAsync({ status: opt.val })
                            .then(() =>
                              setToast({
                                title: 'Availability updated',
                                desc: opt.label,
                                tone: 'success',
                              })
                            )
                            .catch((err) =>
                              setToast({
                                title: 'Blocked',
                                desc: err instanceof Error ? err.message : 'Unable to update.',
                                tone: 'error',
                              })
                            )
                        }
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Duty Punch Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background/70 p-3">
                  <div className="text-xs">
                    <p className="font-bold text-foreground">
                      {t.dutyStatus}:{' '}
                      {activeAttendance
                        ? activeAttendance.status.replace('_', ' ')
                        : 'NOT CHECKED IN'}
                    </p>
                    <p className="text-muted-foreground">
                      {activeAttendance
                        ? `In ${formatOrderAgeLabel(activeAttendance.checkInAt)} ago`
                        : 'Punch in with verified server timestamp'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!activeAttendance ? (
                      <Button
                        size="sm"
                        className="min-h-11"
                        disabled={
                          opsBundle?.staffSettings.allowStaffSelfCheckIn === false ||
                          mutations.recordAttendance.isPending
                        }
                        onClick={() =>
                          void mutations.recordAttendance
                            .mutateAsync({
                              action: 'CHECK_IN',
                              shiftAssignmentId: todayShift?.id ?? null,
                            })
                            .then(() =>
                              setToast({
                                title: t.checkIn,
                                desc: 'Duty started cleanly.',
                                tone: 'success',
                              })
                            )
                        }
                      >
                        <LogIn className="h-4 w-4" />
                        <span>{t.checkIn}</span>
                      </Button>
                    ) : (
                      <>
                        {activeAttendance.status === 'CHECKED_IN' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            onClick={() =>
                              void mutations.recordAttendance.mutateAsync({
                                action: 'BREAK_START',
                              })
                            }
                          >
                            <Coffee className="h-4 w-4" />
                            <span>{t.startBreak}</span>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            onClick={() =>
                              void mutations.recordAttendance.mutateAsync({
                                action: 'BREAK_END',
                              })
                            }
                          >
                            <Clock className="h-4 w-4" />
                            <span>{t.resumeDuty}</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          className="min-h-11"
                          onClick={() =>
                            void mutations.recordAttendance.mutateAsync({
                              action: 'CHECK_OUT',
                            })
                          }
                        >
                          <LogOut className="h-4 w-4" />
                          <span>{t.checkOut}</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Operational Summary Grid */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTab('tables')}
                className="rounded-2xl border bg-card p-4 text-left shadow-subtle hover:border-primary/40"
              >
                <p className="text-xs text-muted-foreground">{t.assignedTables}</p>
                <p className="mt-1 font-heading text-2xl font-extrabold text-foreground">
                  {allAssignedSet.size}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {data.sessions.length} {t.activeSessions}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTab('alerts')}
                className="rounded-2xl border bg-card p-4 text-left shadow-subtle hover:border-primary/40"
              >
                <p className="text-xs text-muted-foreground">{t.pendingRequests}</p>
                <p className="mt-1 font-heading text-2xl font-extrabold text-orbit-ember">
                  {openRequests.length}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Tap to respond</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('ready')}
                className="rounded-2xl border bg-card p-4 text-left shadow-subtle hover:border-primary/40"
              >
                <p className="text-xs text-muted-foreground">{t.readyDishes}</p>
                <p className="mt-1 font-heading text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {readyDishes.length}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Kitchen pickup pass</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="rounded-2xl border bg-card p-4 text-left shadow-subtle hover:border-primary/40"
              >
                <p className="text-xs text-muted-foreground">{t.activeOrders}</p>
                <p className="mt-1 font-heading text-2xl font-extrabold text-foreground">
                  {data.orders.length}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {pendingQrOrders.length} QR pending
                </p>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button className="min-h-12 flex-1" onClick={() => setTab('quick-order')}>
                <PlusCircle className="h-4 w-4" />
                <span>{t.newOrder}</span>
              </Button>
              <Button
                className="min-h-12 flex-1"
                variant="outline"
                onClick={() => setTab('shift')}
              >
                <CalendarDays className="h-4 w-4" />
                <span>{t.shiftTab}</span>
              </Button>
              <Button
                className="min-h-12 flex-1"
                variant="outline"
                onClick={() => setTab('profile')}
              >
                <User className="h-4 w-4" />
                <span>{t.profileTab}</span>
              </Button>
            </div>
          </div>
        ) : null}

        {/* MY TABLES TAB */}
        {tab === 'tables' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border bg-card p-1">
                <button
                  type="button"
                  onClick={() => setTableViewFilter('MY')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    tableViewFilter === 'MY'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {t.assignedTables} ({allAssignedSet.size})
                </button>
                <button
                  type="button"
                  onClick={() => setTableViewFilter('ALL')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    tableViewFilter === 'ALL'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground'
                  }`}
                >
                  {t.allTables} ({data.tables.length})
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {displayedTables.map((table) => {
                const sess = data.sessions.find((s) => s.tableId === table.id);
                const isPrimary = assignedPrimarySet.has(table.id);
                const isBackup = assignedBackupSet.has(table.id);
                return (
                  <div key={table.id} className="space-y-2 rounded-2xl border bg-card p-3">
                    <div className="flex items-center justify-between">
                      {isPrimary ? (
                        <StatusBadge label="Primary Assigned" tone="emerald" dot={false} />
                      ) : isBackup ? (
                        <StatusBadge label="Backup Captain" tone="info" dot={false} />
                      ) : (
                        <StatusBadge label="Floor Table" tone="neutral" dot={false} />
                      )}
                      <span className="font-mono text-xs text-muted-foreground">
                        {table.capacity} seats
                      </span>
                    </div>
                    <TableFloorCard
                      tableCode={table.tableCode}
                      displayName={table.displayName}
                      capacity={table.capacity}
                      status={table.status}
                      activeAmount={
                        sess
                          ? formatCurrencyFromPaise(sess.totalPaise, data.restaurant.currency)
                          : undefined
                      }
                      guestCount={sess?.guestCount}
                    />
                    <div className="flex flex-wrap gap-2">
                      {!sess ? (
                        <Button
                          size="sm"
                          className="min-h-11 flex-1"
                          onClick={() => {
                            setSessionTableId(table.id);
                            setGuestCount(Math.min(4, table.capacity));
                            setSessionPin('');
                          }}
                        >
                          Seat / Open Session
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="sm"
                            className="min-h-11 flex-1"
                            onClick={() => {
                              setQuickTableId(table.id);
                              setTab('quick-order');
                            }}
                          >
                            {t.newOrder}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            disabled={mutations.closeSession.isPending}
                            onClick={() =>
                              void mutations.closeSession
                                .mutateAsync({
                                  sessionId: sess.id,
                                  releaseStatus: 'CLEANING',
                                })
                                .then(() =>
                                  setToast({
                                    title: 'Session closed',
                                    desc: `${table.displayName} marked for cleaning.`,
                                    tone: 'info',
                                  })
                                )
                                .catch((err) =>
                                  setToast({
                                    title: 'Cannot close session',
                                    desc: err instanceof Error ? err.message : 'Check orders.',
                                    tone: 'error',
                                  })
                                )
                            }
                          >
                            End Table
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* ACTIVE ORDERS TAB */}
        {tab === 'orders' ? (
          data.orders.length === 0 ? (
            <EmptyState
              title="No active dining orders"
              description="Customer QR orders and manual tickets appear here immediately."
            />
          ) : (
            <div className="space-y-3">
              {data.orders.map((order) => (
                <div key={order.id} className="space-y-2 rounded-2xl border bg-card/40 p-2">
                  <OrderTicket
                    orderNumber={order.orderNumber}
                    tableLabel={order.tableDisplayName ?? 'Table'}
                    status={order.status}
                    items={order.items.map((it) => ({
                      name: it.variantNameSnapshot
                        ? `${it.itemNameSnapshot} (${it.variantNameSnapshot})`
                        : it.itemNameSnapshot,
                      quantity: it.quantity,
                      notes:
                        [
                          it.addons.map((a) => a.addonNameSnapshot).join(', '),
                          it.specialInstructions,
                        ]
                          .filter(Boolean)
                          .join(' · ') || undefined,
                    }))}
                    elapsedMinutes={formatOrderAgeMinutes(order.createdAt)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
                    <span className="font-mono text-xs font-bold text-foreground">
                      {formatCurrencyFromPaise(order.totalPaise, order.currency)}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {order.status === 'PENDING' || order.status === 'NEW' ? (
                        <>
                          <Button
                            size="sm"
                            className="min-h-11 bg-emerald-700 text-white hover:bg-emerald-800"
                            onClick={() =>
                              void mutations.transitionOrder
                                .mutateAsync({
                                  orderId: order.id,
                                  toStatus: 'ACCEPTED',
                                  expectedVersion: order.version,
                                })
                                .then(() =>
                                  setToast({
                                    title: 'Order accepted',
                                    desc: `${order.orderNumber} confirmed for kitchen KOT.`,
                                    tone: 'success',
                                  })
                                )
                            }
                          >
                            Accept
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11"
                            onClick={() =>
                              setRejectTarget({
                                id: order.id,
                                orderNumber: order.orderNumber,
                                version: order.version,
                              })
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {order.status === 'READY' ? (
                        <Button
                          size="sm"
                          className="min-h-11 bg-emerald-700 text-white hover:bg-emerald-800"
                          onClick={() =>
                            void mutations.transitionOrder.mutateAsync({
                              orderId: order.id,
                              toStatus: 'SERVED',
                              expectedVersion: order.version,
                            })
                          }
                        >
                          Mark Served
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : null}

        {/* SERVICE REQUESTS TAB */}
        {tab === 'alerts' ? (
          <div className="space-y-4">
            {prioritizedRequests.length === 0 ? (
              <EmptyState
                title="No pending guest service calls"
                description="Waiter, Water, Assistance, and Bill alerts route here cleanly in real time."
              />
            ) : (
              prioritizedRequests.map((req) => {
                const isMine = allAssignedSet.has(req.tableId) || req.assignedStaffId === user?.id;
                return (
                  <Card
                    key={req.id}
                    className={
                      isMine
                        ? 'border-primary/45 bg-primary/5'
                        : 'border-amber-500/40 bg-amber-500/5'
                    }
                  >
                    <CardContent className="space-y-2.5 pt-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-heading text-base font-bold">
                              {req.tableDisplayName} ({req.tableCode})
                            </p>
                            {isMine ? (
                              <StatusBadge label="Your Table" tone="emerald" dot={false} />
                            ) : (
                              <StatusBadge label="Fallback Queue" tone="warning" dot={false} />
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatOrderAgeLabel(req.createdAt)} ago
                          </p>
                        </div>
                        <ServiceRequestBadge requestType={req.requestType} status={req.status} />
                      </div>
                      {req.notes ? (
                        <p className="rounded-lg border bg-background/60 p-2 text-xs text-muted-foreground">
                          “{req.notes}”
                        </p>
                      ) : null}
                      {req.requestType === 'REQUEST_BILL' ? (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          Guest requested the bill — alert routed to Cashier &amp; Billing Desk for GST invoice &amp; UPI QR settlement.
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        {req.status === 'PENDING' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11 flex-1"
                            onClick={() =>
                              void mutations.transitionRequest.mutateAsync({
                                requestId: req.id,
                                toStatus: 'ACKNOWLEDGED',
                              })
                            }
                          >
                            <Check className="h-4 w-4" />
                            <span>{t.acknowledge}</span>
                          </Button>
                        ) : null}
                        {req.status === 'PENDING' || req.status === 'ACKNOWLEDGED' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="min-h-11 flex-1"
                            onClick={() =>
                              void mutations.transitionRequest.mutateAsync({
                                requestId: req.id,
                                toStatus: 'IN_PROGRESS',
                              })
                            }
                          >
                            <Play className="h-4 w-4" />
                            <span>{t.inProgress}</span>
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          className="min-h-11 flex-1 bg-emerald-700 text-white hover:bg-emerald-800"
                          onClick={() =>
                            void mutations.transitionRequest.mutateAsync({
                              requestId: req.id,
                              toStatus: 'RESOLVED',
                            })
                          }
                        >
                          <CheckCheck className="h-4 w-4" />
                          <span>{t.resolve}</span>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        ) : null}

        {/* KITCHEN READY DELIVERY TAB */}
        {tab === 'ready' ? (
          <div className="space-y-3">
            {readyDishes.length === 0 ? (
              <EmptyState
                title="No ready dishes on the kitchen pass"
                description="As Kitchen stations mark items READY, tap Confirm Delivered or Serve 1 right here."
                icon={<ChefHat className="h-7 w-7" />}
              />
            ) : (
              readyDishes.map((item) => (
                <div key={item.ticketItemId} className="space-y-1.5">
                  {allAssignedSet.has(item.tableId) ? (
                    <StatusBadge label="Your Assigned Table" tone="emerald" dot={false} />
                  ) : null}
                  <FoodDeliveryQueueCard
                    item={item}
                    busy={mutations.confirmDelivery.isPending}
                    onDeliverPartial={(it, qty) =>
                      void mutations.confirmDelivery
                        .mutateAsync({
                          orderId: it.orderId,
                          ticketItemId: it.ticketItemId,
                          serveQuantity: qty,
                        })
                        .then(() =>
                          setToast({
                            title: 'Partial dish served',
                            desc: `${qty}x ${it.itemName} served to ${it.tableDisplayName}.`,
                            tone: 'success',
                          })
                        )
                    }
                    onDeliverAll={(it) =>
                      void mutations.confirmDelivery
                        .mutateAsync({
                          orderId: it.orderId,
                          ticketItemId: it.ticketItemId,
                          serveQuantity: it.pendingDeliveryQuantity,
                        })
                        .then(() =>
                          setToast({
                            title: 'Dish delivery confirmed',
                            desc: `${it.tableDisplayName} served (${it.orderNumber}).`,
                            tone: 'success',
                          })
                        )
                    }
                  />
                </div>
              ))
            )}
          </div>
        ) : null}

        {/* MANUAL WAITER ORDER TAB (Reuses Day 10 server-side pricing validation) */}
        {tab === 'quick-order' ? (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t.newOrder}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <select
                  aria-label="Select dining table"
                  value={quickTableId}
                  onChange={(e) => setQuickTableId(e.target.value)}
                  className="h-11 w-full cursor-pointer rounded-xl border bg-card px-3 text-sm font-semibold text-foreground shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {sortedTables.map((tb) => {
                    const s = data.sessions.find((se) => se.tableId === tb.id);
                    return (
                      <option key={tb.id} value={tb.id} className="bg-card text-foreground">
                        {allAssignedSet.has(tb.id) ? '★ ' : ''}
                        {tb.displayName} ({tb.tableCode})
                        {s ? ` — ${s.sessionCode}` : ' — Opens Session'}
                      </option>
                    );
                  })}
                </select>

                <SearchInput
                  value={quickSearch}
                  onChange={setQuickSearch}
                  placeholder="Search menu dishes…"
                />

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setQuickCatId('ALL')}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      quickCatId === 'ALL' ? 'bg-primary text-primary-foreground' : 'border'
                    }`}
                  >
                    All
                  </button>
                  {data.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setQuickCatId(cat.id)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                        quickCatId === cat.id ? 'bg-primary text-primary-foreground' : 'border'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {quickFilteredItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTapMenuDish(item)}
                      className="flex flex-col justify-between rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/40"
                    >
                      <span className="line-clamp-2 font-heading text-sm font-bold">
                        {item.name}
                      </span>
                      <span className="mt-1.5 font-mono text-xs font-bold text-primary">
                        {formatCurrencyFromPaise(
                          item.promoPricePaise ?? item.basePricePaise,
                          data.restaurant.currency
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {quickLines.length > 0 ? (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {t.reviewCart} ({quickLines.reduce((n, l) => n + l.quantity, 0)})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {quickLines.map((line) => (
                    <div
                      key={line.key}
                      className="flex items-center justify-between gap-2 rounded-xl border p-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{line.name}</p>
                        {line.variantName ? (
                          <p className="text-xs text-muted-foreground">{line.variantName}</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setQuickLines((prev) =>
                              prev
                                .map((l) =>
                                  l.key === line.key ? { ...l, quantity: l.quantity - 1 } : l
                                )
                                .filter((l) => l.quantity > 0)
                            )
                          }
                          aria-label="Decrease"
                          className="rounded-lg border p-2"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono font-bold">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuickLines((prev) =>
                              prev.map((l) =>
                                l.key === line.key ? { ...l, quantity: l.quantity + 1 } : l
                              )
                            )
                          }
                          aria-label="Increase"
                          className="rounded-lg border p-2"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <input
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                    placeholder="Kitchen notes (optional)..."
                    className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                  />
                  <Button
                    className="min-h-12 w-full"
                    disabled={mutations.submitOrder.isPending}
                    onClick={() =>
                      void mutations.submitOrder
                        .mutateAsync({
                          tableId: quickTableId,
                          sessionId: selectedQuickSession?.id ?? null,
                          guestCount: 2,
                          items: quickLines.map((l) => ({
                            menuItemId: l.menuItemId,
                            variantId: l.variantId,
                            addonIds: l.addonIds,
                            quantity: l.quantity,
                            specialInstructions: l.notes,
                          })),
                          customerInstructions: quickNote,
                          staffNotes: 'Placed via Waiter PWA',
                          idempotencyKey: quickIdemKey,
                        })
                        .then(() => {
                          setQuickLines([]);
                          setQuickNote('');
                          setQuickIdemKey(createClientIdempotencyKey('wtr'));
                          setToast({
                            title: 'Order sent cleanly',
                            desc: 'Server pricing verified and queued.',
                            tone: 'success',
                          });
                          setTab('orders');
                        })
                        .catch((err) =>
                          setToast({
                            title: 'Order blocked',
                            desc: err instanceof Error ? err.message : 'Check table/items.',
                            tone: 'error',
                          })
                        )
                    }
                  >
                    {t.placeOrder} ·{' '}
                    {formatCurrencyFromPaise(quickTotalPaise, data.restaurant.currency)}
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}

        {/* MY SHIFT & ATTENDANCE TAB */}
        {tab === 'shift' ? (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t.shiftTab}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {(opsBundle?.myShifts ?? []).length === 0 ? (
                  <EmptyState
                    title="No upcoming shifts assigned"
                    description="Scheduled morning, afternoon, evening, or split shifts appear here."
                  />
                ) : (
                  opsBundle!.myShifts.map((sh) => (
                    <div
                      key={sh.id}
                      className="flex items-center justify-between gap-2 rounded-xl border bg-background/70 p-3 text-xs"
                    >
                      <div>
                        <p className="font-heading text-sm font-bold text-foreground">
                          {sh.shiftName ?? 'Scheduled Shift'} ({sh.shiftDate})
                        </p>
                        <p className="font-mono text-muted-foreground">
                          {sh.startTime?.slice(0, 5)} – {sh.endTime?.slice(0, 5)}
                          {sh.isOvernight ? ' (+1d)' : ''} · Break {sh.plannedBreakMinutes}m
                        </p>
                      </div>
                      <StatusBadge label={sh.status} tone="info" dot={false} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Recent Attendance Log</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(opsBundle?.myAttendance ?? []).map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-xl border bg-background/70 p-3 text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-foreground">{att.shiftDate}</p>
                      <p className="text-muted-foreground">
                        In: {new Date(att.checkInAt).toLocaleTimeString()} · Worked{' '}
                        {formatWorkedDuration(att.totalWorkedMinutes)}
                      </p>
                    </div>
                    <StatusBadge
                      label={att.status.replace('_', ' ')}
                      tone={att.status === 'CHECKED_IN' ? 'success' : 'neutral'}
                      dot={false}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {/* MY PROFILE & MULTILINGUAL TAB */}
        {tab === 'profile' ? (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t.profileTab}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="rounded-xl border bg-muted/25 p-3 space-y-1">
                  <p className="font-heading text-base font-bold text-foreground">
                    {myProfile?.displayName ?? displayName}
                  </p>
                  <p className="font-mono text-muted-foreground">
                    Code: {myProfile?.employeeCode ?? 'Pending Sync'} ·{' '}
                    {myProfile?.department ?? 'SERVICE'}
                  </p>
                  <p className="text-muted-foreground">
                    Assigned Tables: {allAssignedSet.size} · Sections:{' '}
                    {opsBundle?.assignedSectionIds.length ?? 0}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Globe className="h-4 w-4 text-primary" />
                    <span>{t.languageLabel}</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { code: 'en', label: 'English' },
                        { code: 'hi', label: 'हिन्दी' },
                        { code: 'gu', label: 'ગુજરાતી' },
                      ] as const
                    ).map((langOpt) => (
                      <Button
                        key={langOpt.code}
                        size="sm"
                        className="min-h-11"
                        variant={language === langOpt.code ? 'default' : 'outline'}
                        onClick={() => handleLanguageChange(langOpt.code)}
                      >
                        {langOpt.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t">
                  <p className="font-semibold text-foreground">Orbit Display Theme</p>
                  <ThemePresetSwitcher />
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </main>

      {/* Seat / Open Dining Session Modal */}
      <ResponsiveModal
        open={Boolean(sessionTableId)}
        onClose={() => setSessionTableId(null)}
        title="Open Dining Session"
        description="Starts an active table session for QR & waiter ordering."
      >
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold">Party Guests</label>
            <input
              type="number"
              min={1}
              max={25}
              value={guestCount}
              onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Table PIN (if enabled)</label>
            <input
              value={sessionPin}
              onChange={(e) => setSessionPin(e.target.value)}
              placeholder="Optional 4-digit PIN"
              className="mt-1 h-10 w-full rounded-xl border bg-background px-3 font-mono text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSessionTableId(null)}>
              Cancel
            </Button>
            <Button
              disabled={mutations.openSession.isPending}
              onClick={() =>
                sessionTableId &&
                void mutations.openSession
                  .mutateAsync({
                    tableId: sessionTableId,
                    guestCount,
                    pin: sessionPin,
                  })
                  .then(() => {
                    setSessionTableId(null);
                    setToast({
                      title: 'Table seated',
                      desc: 'Active dining session started.',
                      tone: 'success',
                    });
                  })
              }
            >
              Start Session
            </Button>
          </div>
        </div>
      </ResponsiveModal>

      {/* Reject Order Modal */}
      <ResponsiveModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.orderNumber ?? ''}`}
      >
        <div className="space-y-3">
          <input
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason (minimum 3 characters)..."
            className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                rejectTarget &&
                void mutations.transitionOrder
                  .mutateAsync({
                    orderId: rejectTarget.id,
                    toStatus: 'REJECTED',
                    expectedVersion: rejectTarget.version,
                    reason: rejectReason,
                  })
                  .then(() => {
                    setRejectTarget(null);
                    setRejectReason('');
                  })
              }
            >
              Reject Order
            </Button>
          </div>
        </div>
      </ResponsiveModal>

      {/* Dish Customization Modal */}
      <ResponsiveModal
        open={Boolean(customDish)}
        onClose={() => setCustomDish(null)}
        title={customDish?.name ?? 'Customize Item'}
      >
        {customDish ? (
          <div className="space-y-3">
            {customDish.variants.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold">Select Size / Variant</p>
                {customDish.variants.map((v) => (
                  <label
                    key={v.id}
                    className="flex items-center justify-between rounded-xl border p-2.5 text-sm"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={customVarId === v.id}
                        onChange={() => setCustomVarId(v.id)}
                      />
                      <span>{v.name}</span>
                    </span>
                    <span className="font-mono font-bold">
                      {formatCurrencyFromPaise(v.pricePaise, data.restaurant.currency)}
                    </span>
                  </label>
                ))}
              </div>
            ) : null}

            {customDish.addonGroupLinks.map((lnk) => {
              const grp = addonGroupMap.get(lnk.addonGroupId);
              if (!grp) return null;
              return (
                <div key={grp.id} className="space-y-1.5">
                  <p className="text-xs font-bold">{grp.name}</p>
                  {grp.addons
                    .filter((a) => a.isAvailable)
                    .map((addon) => (
                      <label
                        key={addon.id}
                        className="flex items-center justify-between rounded-xl border p-2.5 text-sm"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={customAddonIds.includes(addon.id)}
                            onChange={() =>
                              setCustomAddonIds((prev) =>
                                prev.includes(addon.id)
                                  ? prev.filter((x) => x !== addon.id)
                                  : [...prev, addon.id]
                              )
                            }
                          />
                          <span>{addon.name}</span>
                        </span>
                        <span className="font-mono text-xs">
                          +{formatCurrencyFromPaise(addon.pricePaise, data.restaurant.currency)}
                        </span>
                      </label>
                    ))}
                </div>
              );
            })}

            <Button
              className="min-h-11 w-full"
              onClick={() => {
                const selectedVar =
                  customDish.variants.find((v) => v.id === customVarId) ?? null;
                const check = validateAndComputeMenuSelectionPrice({
                  basePricePaise: customDish.basePricePaise,
                  promoPricePaise: customDish.promoPricePaise,
                  selectedVariantPricePaise: selectedVar ? selectedVar.pricePaise : null,
                  addonPricesPaise: customDish.addonGroupLinks.flatMap((lnk) =>
                    (addonGroupMap.get(lnk.addonGroupId)?.addons ?? []).map((a) => ({
                      id: a.id,
                      pricePaise: a.pricePaise,
                    }))
                  ),
                  groupRules: customDish.addonGroupLinks
                    .map((lnk) => {
                      const g = addonGroupMap.get(lnk.addonGroupId);
                      if (!g) return null;
                      return {
                        id: g.id,
                        name: g.name,
                        isRequired: lnk.isRequiredOverride ?? g.isRequired,
                        minSelections: lnk.minSelectionsOverride ?? g.minSelections,
                        maxSelections: lnk.maxSelectionsOverride ?? g.maxSelections,
                        addonIds: g.addons.map((a) => a.id),
                      };
                    })
                    .filter((g): g is NonNullable<typeof g> => g !== null),
                  selectedAddonIds: customAddonIds,
                });
                if (!check.valid) {
                  setToast({
                    title: 'Check selection',
                    desc: check.errors[0] ?? 'Missing required add-on.',
                    tone: 'error',
                  });
                  return;
                }
                const key = `${customDish.id}::${customVarId ?? 'base'}::${[...customAddonIds].sort().join(',')}`;
                setQuickLines((prev) => {
                  const idx = prev.findIndex((l) => l.key === key);
                  if (idx >= 0) {
                    return prev.map((l, i) =>
                      i === idx ? { ...l, quantity: l.quantity + 1 } : l
                    );
                  }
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

      <NotificationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Live Waiter Alerts"
        items={drawerItems}
        onMarkAllRead={() => void mutations.acknowledgeNotifications.mutateAsync(undefined)}
      />

      {/* Sticky 5-Tab Bottom One-Handed Navigation */}
      <nav
        aria-label="Waiter bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-2 py-2 backdrop-blur-sm"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5 gap-1">
          {(
            [
              { id: 'home', label: t.homeTab, icon: Home, count: 0 },
              { id: 'tables', label: t.tablesTab, icon: Table2, count: allAssignedSet.size },
              { id: 'quick-order', label: t.orderTab, icon: PlusCircle, count: quickLines.length },
              { id: 'alerts', label: t.requestsTab, icon: BellRing, count: openRequests.length },
              { id: 'ready', label: t.readyTab, icon: ChefHat, count: readyDishes.length },
            ] as const
          ).map(({ id, label, icon: Icon, count }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
                {count > 0 ? (
                  <span className="absolute right-2 top-1 rounded-full bg-amber-400 px-1.5 text-[10px] font-bold text-slate-950">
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

const WAITER_PORTAL: AuthPortalConfig = {
  variant: 'waiter',
  portalLabel: 'Orbit Waiter Workspace',
  welcomeHeading: 'Waiter Sign In',
  welcomeDescription:
    'Sign in to manage assigned tables, service calls, kitchen pickup passes, and shift attendance.',
};

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage portal={WAITER_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage portal={WAITER_PORTAL} />
          </PublicOnlyRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage portal={WAITER_PORTAL} />} />
      <Route path="/auth/callback" element={<AuthCallbackPage portal={WAITER_PORTAL} />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage portal={WAITER_PORTAL} />} />
      <Route path="/access-denied" element={<AccessDeniedPage portal={WAITER_PORTAL} />} />
      <Route
        path="/select-workspace"
        element={
          <ProtectedRoute>
            <WorkspaceSelectorPage portal={WAITER_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/no-workspace"
        element={
          <ProtectedRoute>
            <NoWorkspacePage portal={WAITER_PORTAL} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <AuthorizedRoute
            allowedRoles={['WAITER', 'MANAGER', 'RESTAURANT_ADMIN']}
            requiredPermission="order.read"
          >
            <WaiterWorkspace />
          </AuthorizedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
