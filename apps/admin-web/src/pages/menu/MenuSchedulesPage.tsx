import * as React from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  Clock,
  Edit3,
  Moon,
  Plus,
  Sparkles,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { MENU_SCHEDULE_TYPES, type MenuSchedule, type MenuScheduleType } from '@restropilot/types';
import {
  cn,
  detectMenuScheduleOverlaps,
  isMenuScheduleActiveAt,
} from '@restropilot/utils';
import { menuScheduleFormSchema } from '@restropilot/validation';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ResponsiveModal,
  SkeletonLoader,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { MenuStudioHeader } from '../../components/menu/MenuStudioHeader';
import { useMenuMutations, useMenuStudioBundle } from '../../hooks/useMenuData';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const SCHEDULE_PRESETS: Array<{
  name: string;
  scheduleType: MenuScheduleType;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  description: string;
}> = [
  {
    name: 'Breakfast Menu',
    scheduleType: 'BREAKFAST',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startTime: '07:00',
    endTime: '11:30',
    description: 'Morning South Indian, poha, parathas, and hot beverages',
  },
  {
    name: 'Lunch Menu',
    scheduleType: 'LUNCH',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startTime: '11:30',
    endTime: '15:30',
    description: 'Midday thalis, combos, and lunch specials',
  },
  {
    name: 'Dinner Menu',
    scheduleType: 'DINNER',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startTime: '19:00',
    endTime: '23:30',
    description: 'Full evening à la carte and tandoor specialties',
  },
  {
    name: 'Weekend Specials',
    scheduleType: 'WEEKEND_SPECIAL',
    daysOfWeek: [4, 5, 6],
    startTime: '18:00',
    endTime: '23:30',
    description: 'Friday to Sunday chef specials',
  },
  {
    name: 'Late Night Cravings (Overnight)',
    scheduleType: 'CUSTOM',
    daysOfWeek: [4, 5],
    startTime: '22:00',
    endTime: '02:00',
    description: 'Overnight Friday & Saturday night menu',
  },
];

export function MenuSchedulesPage() {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'menu.manage');
  const { data, isLoading, error, refetch } = useMenuStudioBundle();
  const mutations = useMenuMutations();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingSched, setEditingSched] = React.useState<MenuSchedule | null>(null);
  const [archiveTarget, setArchiveTarget] = React.useState<MenuSchedule | null>(null);
  const [form, setForm] = React.useState({
    name: '',
    scheduleType: 'CUSTOM' as MenuScheduleType,
    description: '',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6] as number[],
    startTime: '09:00',
    endTime: '22:00',
    isEnabled: true,
    priority: 10,
    itemIds: [] as string[],
  });
  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error';
  } | null>(null);

  const overlaps = React.useMemo(
    () => detectMenuScheduleOverlaps(data?.schedules ?? []),
    [data?.schedules]
  );

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load menu schedules"
        description={error instanceof Error ? error.message : 'Try again.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const timezone = data.restaurant.timezone;
  const activeItems = data.items.filter((i) => !i.deletedAt);

  const openCreateModal = (preset?: (typeof SCHEDULE_PRESETS)[number]) => {
    setEditingSched(null);
    setForm({
      name: preset?.name ?? '',
      scheduleType: preset?.scheduleType ?? 'CUSTOM',
      description: preset?.description ?? '',
      daysOfWeek: preset?.daysOfWeek ?? [0, 1, 2, 3, 4, 5, 6],
      startTime: preset?.startTime ?? '09:00',
      endTime: preset?.endTime ?? '22:00',
      isEnabled: true,
      priority: 10,
      itemIds: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (sched: MenuSchedule) => {
    setEditingSched(sched);
    setForm({
      name: sched.name,
      scheduleType: sched.scheduleType,
      description: sched.description ?? '',
      daysOfWeek: sched.daysOfWeek,
      startTime: sched.startTime,
      endTime: sched.endTime,
      isEnabled: sched.isEnabled,
      priority: sched.priority,
      itemIds: sched.itemIds ?? [],
    });
    setModalOpen(true);
  };

  const toggleDay = (day: number) => {
    setForm((p) => ({
      ...p,
      daysOfWeek: p.daysOfWeek.includes(day)
        ? p.daysOfWeek.filter((d) => d !== day)
        : [...p.daysOfWeek, day].sort((a, b) => a - b),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = menuScheduleFormSchema.parse({
        id: editingSched?.id ?? null,
        name: form.name,
        scheduleType: form.scheduleType,
        description: form.description,
        daysOfWeek: form.daysOfWeek,
        startTime: form.startTime,
        endTime: form.endTime,
        isEnabled: form.isEnabled,
        priority: form.priority,
        itemIds: form.itemIds,
      });

      await mutations.saveSchedule.mutateAsync(parsed);
      setModalOpen(false);
      setToast({
        title: editingSched ? 'Schedule updated' : 'Schedule created',
        desc: `"${parsed.name}" evaluated in ${timezone}.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Save failed',
        desc: err instanceof Error ? err.message : 'Check schedule days and time window.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <MenuStudioHeader
        restaurantName={data.restaurant.name}
        title="Menu Scheduling"
        description={`Configure Breakfast, Lunch, Dinner, Weekend Specials, and Overnight windows in ${timezone}.`}
        badgeLabel={`${data.schedules.filter((s) => s.isEnabled).length} Active`}
        actions={
          canManage ? (
            <Button size="sm" variant="secondary" onClick={() => openCreateModal()}>
              <CalendarClock className="h-4 w-4" />
              <span>New Schedule</span>
            </Button>
          ) : undefined
        }
      />

      {canManage ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-xs shadow-subtle">
          <span className="flex items-center gap-1.5 font-semibold text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Quick Presets:
          </span>
          {SCHEDULE_PRESETS.map((preset) => (
            <Button
              key={preset.name}
              size="sm"
              variant="outline"
              onClick={() => openCreateModal(preset)}
            >
              + {preset.name}
            </Button>
          ))}
        </div>
      ) : null}

      {/* Overlapping Schedules Notice */}
      {overlaps.length > 0 ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-1">
            <p className="font-bold">Overlapping Schedules Detected</p>
            <p>
              Dishes linked to multiple overlapping enabled schedules remain available whenever at least one active window matches:
            </p>
            <ul className="list-disc pl-4">
              {overlaps.map((ov) => (
                <li key={`${ov.scheduleAId}-${ov.scheduleBId}`}>
                  <strong>{ov.scheduleAName}</strong> &amp; <strong>{ov.scheduleBName}</strong> overlap on{' '}
                  {ov.sharedDays.map((d) => DAY_LABELS[d]).join(', ')}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {data.schedules.length === 0 ? (
        <EmptyState
          title="No menu schedules configured"
          description="Create schedules for Breakfast, Lunch, Dinner, or Weekend Specials — or use a preset above."
          action={
            canManage ? (
              <Button onClick={() => openCreateModal()}>
                <Plus className="h-4 w-4" />
                <span>Create First Schedule</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.schedules.map((sched) => {
            const activeNow = isMenuScheduleActiveAt(sched, timezone);
            const isOvernight = sched.endTime < sched.startTime;
            const assignedCount = sched.itemIds?.length ?? 0;

            return (
              <Card key={sched.id} className="shadow-subtle">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="font-heading text-base">{sched.name}</CardTitle>
                        <StatusBadge
                          label={sched.scheduleType.replace('_', ' ')}
                          tone="info"
                          dot={false}
                        />
                        <StatusBadge
                          label={
                            !sched.isEnabled
                              ? 'Disabled'
                              : activeNow
                                ? 'Active Now'
                                : 'Scheduled'
                          }
                          tone={!sched.isEnabled ? 'neutral' : activeNow ? 'success' : 'warning'}
                        />
                      </div>
                      <CardDescription className="mt-1">
                        {sched.description || 'Custom service window'}
                      </CardDescription>
                    </div>

                    {canManage ? (
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="outline" onClick={() => openEditModal(sched)}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setArchiveTarget(sched)}
                          title="Archive schedule"
                        >
                          <Archive className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background p-2.5">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <Clock className="h-4 w-4 text-primary" />
                      <span>
                        {sched.startTime} – {sched.endTime}
                      </span>
                      {isOvernight ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <Moon className="h-3 w-3" />
                          Overnight
                        </span>
                      ) : null}
                    </div>
                    <span className="text-muted-foreground">{assignedCount} linked dish(es)</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {DAY_LABELS.map((label, idx) => {
                        const included = sched.daysOfWeek.includes(idx);
                        return (
                          <span
                            key={label}
                            className={cn(
                              'rounded px-2 py-0.5 text-[11px] font-semibold',
                              included
                                ? 'bg-emeraldDeep text-white'
                                : 'bg-muted text-muted-foreground/60'
                            )}
                          >
                            {label}
                          </span>
                        );
                      })}
                    </div>

                    {canManage ? (
                      <label className="flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={sched.isEnabled}
                          disabled={mutations.toggleSchedule.isPending}
                          onChange={(e) =>
                            void mutations.toggleSchedule.mutateAsync({
                              scheduleId: sched.id,
                              isEnabled: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-primary"
                        />
                        <span>Enabled</span>
                      </label>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Schedule Modal */}
      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSched ? `Edit "${editingSched.name}"` : 'Create Menu Schedule'}
        description={`Times are evaluated in ${timezone}. Overnight end times (e.g. 22:00 → 02:00) spill into the next day automatically.`}
        className="max-w-2xl"
      >
        <form onSubmit={handleSave} className="max-h-[75vh] space-y-4 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Schedule Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Breakfast Menu"
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Schedule Type</label>
              <select
                value={form.scheduleType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, scheduleType: e.target.value as MenuScheduleType }))
                }
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              >
                {MENU_SCHEDULE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Description</label>
            <input
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Optional schedule notes"
              className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
            />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold">Days of Week *</p>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS.map((label, idx) => {
                const active = form.daysOfWeek.includes(idx);
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                      active
                        ? 'border-emeraldDeep bg-emeraldDeep text-white'
                        : 'bg-background text-muted-foreground'
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold">Start Time (24h)</label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">End Time (24h)</label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
              {form.endTime < form.startTime ? (
                <p className="mt-1 text-[11px] font-medium text-amber-600">
                  Overnight range (ends next day)
                </p>
              ) : null}
            </div>

            <div>
              <label className="text-xs font-semibold">Priority</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-semibold">
                Assign Dishes ({form.itemIds.length} selected)
              </p>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, itemIds: activeItems.map((i) => i.id) }))}
                  className="font-semibold text-primary hover:underline"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, itemIds: [] }))}
                  className="text-muted-foreground hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="grid max-h-44 gap-1.5 overflow-y-auto rounded-lg border bg-background p-2.5 sm:grid-cols-2">
              {activeItems.map((item) => {
                const checked = form.itemIds.includes(item.id);
                return (
                  <label key={item.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setForm((p) => ({
                          ...p,
                          itemIds: e.target.checked
                            ? [...p.itemIds, item.id]
                            : p.itemIds.filter((id) => id !== item.id),
                        }));
                      }}
                      className="h-3.5 w-3.5 accent-primary"
                    />
                    <span className="truncate">{item.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.isEnabled}
              onChange={(e) => setForm((p) => ({ ...p, isEnabled: e.target.checked }))}
              className="h-4 w-4 accent-primary"
            />
            <span>Schedule enabled</span>
          </label>

          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.saveSchedule.isPending}>
              {mutations.saveSchedule.isPending ? 'Saving...' : 'Save Schedule'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (!archiveTarget) return;
          void mutations.archiveSchedule
            .mutateAsync(archiveTarget.id)
            .then(() =>
              setToast({
                title: 'Schedule archived',
                desc: `"${archiveTarget.name}" removed from active schedules.`,
                tone: 'success',
              })
            )
            .catch((err) =>
              setToast({
                title: 'Archive failed',
                desc: err instanceof Error ? err.message : 'Unable to archive schedule.',
                tone: 'error',
              })
            );
        }}
        title={`Archive "${archiveTarget?.name ?? ''}"?`}
        description="Dishes previously linked only to this schedule will revert to All-Day availability."
        confirmLabel="Archive Schedule"
        destructive
      />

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
