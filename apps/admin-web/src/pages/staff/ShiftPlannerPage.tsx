import * as React from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Moon,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import {
  STAFF_DEPARTMENTS,
  STAFF_SHIFT_TYPES,
  type StaffDepartment,
  type StaffShiftAssignmentRecord,
  type StaffShiftTemplate,
  type StaffShiftType,
} from '@restropilot/types';
import { computeShiftUtcWindow, doUtcIntervalsOverlap } from '@restropilot/utils';
import { staffShiftAssignmentSchema, staffShiftTemplateSchema } from '@restropilot/validation';
import {
  BentoCard,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  OrbitTabs,
  ResponsiveModal,
  SelectControl,
  ShiftCalendarGrid,
  SideDrawer,
  SkeletonLoader,
  StaffDepartmentBadge,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import { StaffStudioHeader } from '../../components/staff/StaffStudioHeader';
import { useStaffCommandBundle, useStaffMutations } from '../../hooks/useStaffData';

function buildSevenDayWindow(startYmd: string): string[] {
  const [y, m, d] = startYmd.split('-').map(Number);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + i));
    return dt.toISOString().slice(0, 10);
  });
}

export function ShiftPlannerPage() {
  const permissions = usePermissions();
  const canManage = hasPermission(permissions, 'staff.shifts.manage');
  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const mutations = useStaffMutations();

  const [tab, setTab] = React.useState<'WEEKLY' | 'DAILY' | 'TEMPLATES'>('WEEKLY');
  const [weekStartYmd, setWeekStartYmd] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [departmentFilter, setDepartmentFilter] = React.useState('ALL');

  const [templateModalOpen, setTemplateModalOpen] = React.useState(false);
  const [assignModalOpen, setAssignModalOpen] = React.useState(false);
  const [selectedAssignment, setSelectedAssignment] =
    React.useState<StaffShiftAssignmentRecord | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<StaffShiftAssignmentRecord | null>(null);

  const [templateForm, setTemplateForm] = React.useState({
    id: '' as string,
    shiftName: '',
    shiftType: 'MORNING' as StaffShiftType,
    startTime: '09:00',
    endTime: '17:00',
    breakMinutes: '30',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6] as number[],
    colorHex: '#8B5CF6',
    notes: '',
  });

  const [assignForm, setAssignForm] = React.useState({
    shiftId: '',
    userId: '',
    shiftDate: new Date().toISOString().slice(0, 10),
    department: 'SERVICE' as StaffDepartment,
    notes: '',
  });

  const [toast, setToast] = React.useState<{
    title: string;
    desc: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);

  if (isLoading) return <SkeletonLoader lines={8} />;
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load Shift Planner"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const weekDates = buildSevenDayWindow(weekStartYmd);
  const shownDates = tab === 'DAILY' ? [weekStartYmd] : weekDates;

  const activeProfiles = data.profiles.filter(
    (p) =>
      p.isMembershipActive &&
      p.employmentStatus === 'ACTIVE' &&
      (departmentFilter === 'ALL' || p.department === departmentFilter)
  );

  const openTemplateEditor = (tpl?: StaffShiftTemplate) => {
    if (tpl) {
      setTemplateForm({
        id: tpl.id,
        shiftName: tpl.shiftName,
        shiftType: tpl.shiftType,
        startTime: tpl.startTime.slice(0, 5),
        endTime: tpl.endTime.slice(0, 5),
        breakMinutes: String(tpl.breakMinutes),
        daysOfWeek: tpl.daysOfWeek,
        colorHex: tpl.colorHex,
        notes: tpl.notes ?? '',
      });
    } else {
      setTemplateForm({
        id: '',
        shiftName: '',
        shiftType: 'MORNING',
        startTime: '09:00',
        endTime: '17:00',
        breakMinutes: '30',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        colorHex: '#8B5CF6',
        notes: '',
      });
    }
    setTemplateModalOpen(true);
  };

  const selectedTemplate = data.shifts.find((s) => s.id === assignForm.shiftId);
  const previewWindow =
    selectedTemplate && assignForm.shiftDate
      ? computeShiftUtcWindow({
          shiftDateYmd: assignForm.shiftDate,
          startTimeHHMM: selectedTemplate.startTime,
          endTimeHHMM: selectedTemplate.endTime,
          timezone: data.restaurant.timezone,
        })
      : null;

  const hasClientConflict =
    previewWindow && assignForm.userId
      ? data.shiftAssignments.some(
          (existing) =>
            existing.userId === assignForm.userId &&
            existing.status !== 'CANCELLED' &&
            doUtcIntervalsOverlap(
              existing.startsAtUtc,
              existing.endsAtUtc,
              previewWindow.startsAtUtc,
              previewWindow.endsAtUtc
            )
        )
      : false;

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = staffShiftTemplateSchema.parse({
        id: templateForm.id || null,
        shiftName: templateForm.shiftName,
        shiftType: templateForm.shiftType,
        startTime: templateForm.startTime,
        endTime: templateForm.endTime,
        breakMinutes: Number(templateForm.breakMinutes),
        isOvernight: templateForm.endTime <= templateForm.startTime,
        daysOfWeek: templateForm.daysOfWeek,
        colorHex: templateForm.colorHex,
        notes: templateForm.notes,
        isActive: true,
      });
      await mutations.upsertShift.mutateAsync({
        id: parsed.id ?? undefined,
        shiftName: parsed.shiftName,
        shiftType: parsed.shiftType,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        breakMinutes: parsed.breakMinutes,
        isOvernight: parsed.isOvernight,
        daysOfWeek: parsed.daysOfWeek,
        colorHex: parsed.colorHex,
        notes: parsed.notes,
        isActive: true,
      });
      setTemplateModalOpen(false);
      setToast({
        title: 'Shift template saved',
        desc: `${parsed.shiftName} (${parsed.startTime}–${parsed.endTime}) ready for scheduling.`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Template save failed',
        desc: err instanceof Error ? err.message : 'Check shift timing inputs.',
        tone: 'error',
      });
    }
  };

  const handleAssignShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = staffShiftAssignmentSchema.parse(assignForm);
      await mutations.assignShift.mutateAsync({
        shiftId: parsed.shiftId,
        userId: parsed.userId,
        shiftDate: parsed.shiftDate,
        department: parsed.department,
        notes: parsed.notes,
      });
      setAssignModalOpen(false);
      setToast({
        title: 'Shift scheduled',
        desc: `Assigned on ${parsed.shiftDate} (${data.restaurant.timezone}).`,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Schedule conflict or error',
        desc: err instanceof Error ? err.message : 'Could not schedule shift.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Shift Templates & Weekly Roster Planner"
        description={`Timezone-aware scheduling (${data.restaurant.timezone}) with overnight shift windows and server conflict detection.`}
        realtimeState={realtimeState}
        pendingRequestsCount={data.pendingServiceRequestsCount}
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => openTemplateEditor()}>
                <Plus className="h-4 w-4" />
                <span>New Shift Template</span>
              </Button>
              <Button
                size="sm"
                variant="glow"
                disabled={data.shifts.length === 0}
                onClick={() => {
                  setAssignForm((p) => ({
                    ...p,
                    shiftId: p.shiftId || data.shifts[0]?.id || '',
                    userId: p.userId || activeProfiles[0]?.userId || '',
                  }));
                  setAssignModalOpen(true);
                }}
              >
                <CalendarPlus className="h-4 w-4" />
                <span>Assign Shift</span>
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <OrbitTabs
          ariaLabel="Shift planner views"
          activeId={tab}
          onSelect={(id) => setTab(id as typeof tab)}
          tabs={[
            { id: 'WEEKLY', label: 'Weekly Roster' },
            { id: 'DAILY', label: 'Daily View' },
            { id: 'TEMPLATES', label: 'Shift Templates', badge: data.shifts.length },
          ]}
        />

        {tab !== 'TEMPLATES' ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label="Start date"
              value={weekStartYmd}
              onChange={(e) => setWeekStartYmd(e.target.value)}
              className="w-40"
            />
            <SelectControl
              aria-label="Filter department"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'All Departments' },
                ...STAFF_DEPARTMENTS.map((d) => ({ value: d, label: d })),
              ]}
            />
          </div>
        ) : null}
      </div>

      {tab !== 'TEMPLATES' ? (
        activeProfiles.length === 0 ? (
          <EmptyState
            title="No staff matching filter"
            description="Change department filter or onboard employees first."
          />
        ) : (
          <ShiftCalendarGrid
            dates={shownDates}
            profiles={activeProfiles}
            assignments={data.shiftAssignments}
            canManage={canManage}
            onQuickAssign={(userId, shiftDate) => {
              const targetProf = activeProfiles.find((p) => p.userId === userId);
              setAssignForm({
                shiftId: data.shifts[0]?.id ?? '',
                userId,
                shiftDate,
                department: targetProf?.department ?? 'SERVICE',
                notes: '',
              });
              setAssignModalOpen(true);
            }}
            onSelectAssignment={(a) => setSelectedAssignment(a)}
            onCancelAssignment={(a) => setCancelTarget(a)}
          />
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.shifts.length === 0 ? (
            <EmptyState
              title="No shift templates created"
              description="Define Morning, Evening, Split, or custom overnight shifts for fast roster scheduling."
              icon={<CalendarDays className="h-7 w-7" />}
              action={
                canManage ? (
                  <Button size="sm" onClick={() => openTemplateEditor()}>
                    Create First Shift Template
                  </Button>
                ) : undefined
              }
            />
          ) : (
            data.shifts.map((tpl) => (
              <BentoCard
                key={tpl.id}
                title={tpl.shiftName}
                description={`${tpl.startTime.slice(0, 5)} – ${tpl.endTime.slice(0, 5)} · Break ${tpl.breakMinutes}m`}
                badge={
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={tpl.shiftType} tone="info" dot={false} />
                    {tpl.isOvernight ? (
                      <StatusBadge label="Overnight +1d" tone="warning" dot={false} />
                    ) : null}
                  </div>
                }
              >
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Active days: {tpl.daysOfWeek.length} / week</span>
                    </span>
                    <span
                      className="h-3.5 w-3.5 rounded-full border"
                      style={{ backgroundColor: tpl.colorHex }}
                    />
                  </div>
                  {tpl.notes ? (
                    <p className="rounded-lg bg-muted/40 p-2 text-muted-foreground">{tpl.notes}</p>
                  ) : null}
                  {canManage ? (
                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openTemplateEditor(tpl)}
                      >
                        Edit Template
                      </Button>
                    </div>
                  ) : null}
                </div>
              </BentoCard>
            ))
          )}
        </div>
      )}

      {/* Template Modal */}
      <ResponsiveModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title={templateForm.id ? 'Edit Shift Template' : 'Create Shift Template'}
        description="End times equal or earlier than start times automatically span overnight (+1 day)."
      >
        <form onSubmit={(e) => void handleSaveTemplate(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Template Name *</label>
              <Input
                required
                value={templateForm.shiftName}
                onChange={(e) =>
                  setTemplateForm((p) => ({ ...p, shiftName: e.target.value }))
                }
                placeholder="e.g. Evening Service"
              />
            </div>
            <SelectControl
              label="Shift Category"
              value={templateForm.shiftType}
              onChange={(e) =>
                setTemplateForm((p) => ({
                  ...p,
                  shiftType: e.target.value as StaffShiftType,
                }))
              }
              options={STAFF_SHIFT_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold">Start (24h) *</label>
              <Input
                required
                type="time"
                value={templateForm.startTime}
                onChange={(e) =>
                  setTemplateForm((p) => ({ ...p, startTime: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold">End (24h) *</label>
              <Input
                required
                type="time"
                value={templateForm.endTime}
                onChange={(e) =>
                  setTemplateForm((p) => ({ ...p, endTime: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Break (mins)</label>
              <Input
                type="number"
                min={0}
                max={240}
                value={templateForm.breakMinutes}
                onChange={(e) =>
                  setTemplateForm((p) => ({ ...p, breakMinutes: e.target.value }))
                }
              />
            </div>
          </div>

          {templateForm.endTime <= templateForm.startTime ? (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
              <Moon className="h-4 w-4 shrink-0" />
              <span>Overnight window detected: extends onto next calendar day automatically.</span>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTemplateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.upsertShift.isPending}>
              Save Template
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Assign Shift Modal */}
      <ResponsiveModal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Schedule Employee Shift"
        description={`Validates overlapping windows in ${data.restaurant.timezone} before saving.`}
      >
        <form onSubmit={(e) => void handleAssignShift(e)} className="space-y-3">
          <SelectControl
            label="Employee *"
            value={assignForm.userId}
            onChange={(e) => {
              const uid = e.target.value;
              const p = activeProfiles.find((m) => m.userId === uid);
              setAssignForm((prev) => ({
                ...prev,
                userId: uid,
                department: p?.department ?? prev.department,
              }));
            }}
            options={[
              { value: '', label: 'Select team member…' },
              ...activeProfiles.map((p) => ({
                value: p.userId,
                label: `${p.displayName} (${p.department})`,
              })),
            ]}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectControl
              label="Shift Template *"
              value={assignForm.shiftId}
              onChange={(e) => setAssignForm((p) => ({ ...p, shiftId: e.target.value }))}
              options={data.shifts.map((s) => ({
                value: s.id,
                label: `${s.shiftName} (${s.startTime.slice(0, 5)}–${s.endTime.slice(0, 5)})`,
              }))}
            />
            <div>
              <label className="text-xs font-semibold">Shift Date *</label>
              <Input
                required
                type="date"
                value={assignForm.shiftDate}
                onChange={(e) =>
                  setAssignForm((p) => ({ ...p, shiftDate: e.target.value }))
                }
              />
            </div>
          </div>

          <SelectControl
            label="Department"
            value={assignForm.department}
            onChange={(e) =>
              setAssignForm((p) => ({
                ...p,
                department: e.target.value as StaffDepartment,
              }))
            }
            options={STAFF_DEPARTMENTS.map((d) => ({ value: d, label: d }))}
          />

          {previewWindow ? (
            <div className="rounded-xl border bg-muted/25 p-3 text-xs text-muted-foreground">
              <p>
                UTC Span: <span className="font-mono">{previewWindow.startsAtUtc}</span> →{' '}
                <span className="font-mono">{previewWindow.endsAtUtc}</span>
              </p>
              {previewWindow.isOvernight ? (
                <p className="mt-1 font-semibold text-amber-600 dark:text-amber-400">
                  Overnight shift (+1 calendar day end).
                </p>
              ) : null}
            </div>
          ) : null}

          {hasClientConflict ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Overlapping shift detected for this employee. Database will block conflicting
                assignment (`SHIFT_CONFLICT`).
              </span>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.assignShift.isPending}>
              Schedule Shift
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      {/* Assignment Detail Side Drawer */}
      <SideDrawer
        open={Boolean(selectedAssignment)}
        onClose={() => setSelectedAssignment(null)}
        title={selectedAssignment?.staffName ?? 'Shift Details'}
        description={
          selectedAssignment
            ? `${selectedAssignment.shiftName ?? 'Shift'} · ${selectedAssignment.shiftDate}`
            : undefined
        }
        badge={
          selectedAssignment ? (
            <StaffDepartmentBadge department={selectedAssignment.department} />
          ) : undefined
        }
        footer={
          selectedAssignment &&
          canManage &&
          selectedAssignment.status !== 'CANCELLED' ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setCancelTarget(selectedAssignment)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Cancel Assignment</span>
            </Button>
          ) : undefined
        }
      >
        {selectedAssignment ? (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border bg-muted/25 p-3 space-y-1.5">
              <p>
                <strong>Window:</strong> {selectedAssignment.startTime?.slice(0, 5)} –{' '}
                {selectedAssignment.endTime?.slice(0, 5)}{' '}
                {selectedAssignment.isOvernight ? '(Overnight +1d)' : ''}
              </p>
              <p>
                <strong>Planned Break:</strong> {selectedAssignment.plannedBreakMinutes} min
              </p>
              <p>
                <strong>Status:</strong> {selectedAssignment.status}
              </p>
              {selectedAssignment.notes ? (
                <p>
                  <strong>Notes:</strong> {selectedAssignment.notes}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </SideDrawer>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        destructive
        title="Cancel Scheduled Shift?"
        description={`Cancel ${cancelTarget?.staffName ?? 'employee'}'s ${cancelTarget?.shiftName ?? ''} shift on ${cancelTarget?.shiftDate ?? ''}?`}
        confirmLabel="Cancel Shift"
        onConfirm={() => {
          if (!cancelTarget) return;
          void mutations.cancelShiftAssignment
            .mutateAsync({
              assignmentId: cancelTarget.id,
              reason: 'Cancelled from Shift Planner',
            })
            .then(() => {
              setSelectedAssignment(null);
              setToast({
                title: 'Shift cancelled',
                desc: 'Roster updated cleanly.',
                tone: 'info',
              });
            });
        }}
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
