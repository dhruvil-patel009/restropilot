import * as React from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  LogIn,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ROLE_LABELS, useAuth, usePermissions } from '@restropilot/auth';
import { hasPermission } from '@restropilot/permissions';
import { formatOrderAgeLabel, formatWorkedDuration } from '@restropilot/utils';
import { staffAttendanceCorrectionSchema } from '@restropilot/validation';
import {
  BentoCard,
  BentoGrid,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Input,
  ResponsiveModal,
  SelectControl,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  Toast,
} from '@restropilot/ui';
import type { StaffAttendanceRecord } from '@restropilot/types';
import { StaffStudioHeader } from '../../components/staff/StaffStudioHeader';
import { useStaffCommandBundle, useStaffMutations } from '../../hooks/useStaffData';

function toLocalDatetimeInput(iso: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function AttendanceDashboardPage() {
  const { user } = useAuth();
  const permissions = usePermissions();
  const canManageAttendance = hasPermission(permissions, 'staff.attendance.manage');
  const canSelfAttendance = hasPermission(permissions, 'staff.self.attendance');

  const { data, isLoading, error, refetch, realtimeState } = useStaffCommandBundle();
  const mutations = useStaffMutations();

  const [staffFilter, setStaffFilter] = React.useState('ALL');
  const [correctTarget, setCorrectTarget] = React.useState<StaffAttendanceRecord | null>(null);
  const [corrForm, setCorrForm] = React.useState({
    checkInLocal: '',
    checkOutLocal: '',
    breakMinutes: '0',
    reason: '',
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
        title="Unable to load Attendance Dashboard"
        description={error instanceof Error ? error.message : 'Check workspace permissions.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const activeAttendance = data.attendance.filter(
    (a) => a.checkOutAt === null && (a.status === 'CHECKED_IN' || a.status === 'ON_BREAK')
  );
  const myActiveSession = activeAttendance.find((a) => a.userId === user?.id) ?? null;

  const filteredLogs = data.attendance.filter(
    (a) => staffFilter === 'ALL' || a.userId === staffFilter
  );

  const runPunch = async (
    action: 'CHECK_IN' | 'BREAK_START' | 'BREAK_END' | 'CHECK_OUT',
    targetUserId?: string
  ) => {
    try {
      await mutations.recordAttendance.mutateAsync({ action, targetUserId });
      setToast({
        title: `Attendance: ${action.replace('_', ' ')}`,
        desc: 'Recorded using trusted server UTC timestamp.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Attendance blocked',
        desc: err instanceof Error ? err.message : 'Check attendance rules.',
        tone: 'error',
      });
    }
  };

  const openCorrection = (att: StaffAttendanceRecord) => {
    setCorrectTarget(att);
    setCorrForm({
      checkInLocal: toLocalDatetimeInput(att.checkInAt),
      checkOutLocal: toLocalDatetimeInput(att.checkOutAt),
      breakMinutes: String(att.totalBreakMinutes ?? 0),
      reason: att.correctionReason ?? '',
    });
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    try {
      const checkInIso = new Date(corrForm.checkInLocal).toISOString();
      const checkOutIso = corrForm.checkOutLocal
        ? new Date(corrForm.checkOutLocal).toISOString()
        : null;
      const parsed = staffAttendanceCorrectionSchema.parse({
        attendanceId: correctTarget.id,
        checkInAt: checkInIso,
        checkOutAt: checkOutIso,
        breakMinutes: Number(corrForm.breakMinutes),
        reason: corrForm.reason,
      });
      await mutations.correctAttendance.mutateAsync({
        attendanceId: parsed.attendanceId,
        checkInAt: parsed.checkInAt,
        checkOutAt: parsed.checkOutAt,
        breakMinutes: parsed.breakMinutes,
        reason: parsed.reason,
      });
      setCorrectTarget(null);
      setToast({
        title: 'Attendance corrected',
        desc: 'Audit reason and recalculated duration saved cleanly.',
        tone: 'success',
      });
    } catch (err) {
      setToast({
        title: 'Correction failed',
        desc: err instanceof Error ? err.message : 'Verify check-in/out times and reason.',
        tone: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <StaffStudioHeader
        restaurantName={data.restaurant.name}
        title="Staff Attendance & Break Logs"
        description="Server-timestamp check-in/out tracking with duplicate session prevention and audited corrections."
        realtimeState={realtimeState}
        pendingRequestsCount={data.pendingServiceRequestsCount}
      />

      <BentoGrid columns={4}>
        <StatCard
          title="Currently Checked In"
          value={String(activeAttendance.filter((a) => a.status === 'CHECKED_IN').length)}
          hint="Active floor & kitchen duty"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="available"
        />
        <StatCard
          title="On Break"
          value={String(activeAttendance.filter((a) => a.status === 'ON_BREAK').length)}
          hint={`Grace limit ${data.settings.breakGraceMinutes} min`}
          icon={<Coffee className="h-5 w-5" />}
          accent="info"
        />
        <StatCard
          title="Total Logged Sessions"
          value={String(data.attendance.length)}
          hint="Recent check-ins recorded"
          icon={<Clock className="h-5 w-5" />}
          accent="primary"
        />
        <StatCard
          title="Audited Corrections"
          value={String(data.attendance.filter((a) => a.status === 'CORRECTED').length)}
          hint="Manager adjustments logged"
          icon={<ShieldCheck className="h-5 w-5" />}
          accent="ember"
        />
      </BentoGrid>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Self Check-In Console */}
        <BentoCard
          className="lg:col-span-4"
          title="My Duty Punch Console"
          description={
            data.settings.allowStaffSelfCheckIn
              ? 'Timestamps use trusted PostgreSQL server time; concurrent active check-ins are prevented.'
              : 'Self check-in is disabled in Staff Settings. Ask your manager to punch you in.'
          }
          highlight={myActiveSession ? 'available' : 'none'}
        >
          <div className="space-y-4">
            {myActiveSession ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs">
                <p className="font-bold text-emerald-700 dark:text-emerald-300">
                  Status: {myActiveSession.status.replace('_', ' ')}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Started {formatOrderAgeLabel(myActiveSession.checkInAt)} ago · Break:{' '}
                  {myActiveSession.totalBreakMinutes}m
                </p>
              </div>
            ) : (
              <div className="rounded-xl border bg-muted/30 p-3 text-xs text-muted-foreground">
                Not currently checked in for a duty session.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!myActiveSession ? (
                <Button
                  size="sm"
                  disabled={
                    (!canSelfAttendance && !canManageAttendance) ||
                    (!data.settings.allowStaffSelfCheckIn && !canManageAttendance) ||
                    mutations.recordAttendance.isPending
                  }
                  onClick={() => void runPunch('CHECK_IN')}
                >
                  <LogIn className="h-4 w-4" />
                  <span>Check In</span>
                </Button>
              ) : (
                <>
                  {myActiveSession.status === 'CHECKED_IN' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={mutations.recordAttendance.isPending}
                      onClick={() => void runPunch('BREAK_START')}
                    >
                      <Coffee className="h-4 w-4" />
                      <span>Start Break</span>
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={mutations.recordAttendance.isPending}
                      onClick={() => void runPunch('BREAK_END')}
                    >
                      <Clock className="h-4 w-4" />
                      <span>Resume Duty</span>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={mutations.recordAttendance.isPending}
                    onClick={() => void runPunch('CHECK_OUT')}
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Check Out</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </BentoCard>

        {/* Active On-Duty Team */}
        <BentoCard
          className="lg:col-span-8"
          title="Live On-Duty Roster"
          description="Staff currently checked in or on break across the workspace."
        >
          {activeAttendance.length === 0 ? (
            <EmptyState
              title="No active duty sessions"
              description="Checked-in employees will appear here in real time."
              icon={<Users className="h-6 w-6" />}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeAttendance.map((att) => {
                const prof = data.profiles.find((p) => p.userId === att.userId);
                return (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-background/70 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-bold text-foreground">
                        {att.staffName ?? prof?.displayName ?? 'Team Member'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {prof ? ROLE_LABELS[prof.role] : att.department} · In{' '}
                        {formatOrderAgeLabel(att.checkInAt)} ago
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge
                        label={att.status.replace('_', ' ')}
                        tone={att.status === 'ON_BREAK' ? 'info' : 'success'}
                        pulse={att.status === 'CHECKED_IN'}
                      />
                      {canManageAttendance ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void runPunch('CHECK_OUT', att.userId)}
                        >
                          Punch Out
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </BentoCard>
      </div>

      <BentoCard
        title="Attendance History & Audited Corrections"
        description="Complete non-payroll operational time log."
        action={
          <SelectControl
            aria-label="Filter employee logs"
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'All Staff Members' },
              ...data.profiles.map((p) => ({ value: p.userId, label: p.displayName })),
            ]}
          />
        }
      >
        <DataTable
          rows={filteredLogs}
          rowKey={(r) => r.id}
          columns={[
            {
              key: 'staff',
              header: 'Team Member',
              render: (r) => (
                <div>
                  <p className="font-semibold text-foreground">{r.staffName ?? 'Staff'}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{r.shiftDate}</p>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'State',
              render: (r) => (
                <div className="space-y-1">
                  <StatusBadge
                    label={r.status.replace('_', ' ')}
                    tone={
                      r.status === 'CHECKED_IN'
                        ? 'success'
                        : r.status === 'CORRECTED'
                          ? 'warning'
                          : 'neutral'
                    }
                    dot={false}
                  />
                  {r.correctionReason ? (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Reason: {r.correctionReason}
                    </p>
                  ) : null}
                </div>
              ),
            },
            {
              key: 'times',
              header: 'Check-In / Out',
              render: (r) => (
                <div className="font-mono text-xs text-muted-foreground">
                  <div>In: {new Date(r.checkInAt).toLocaleString()}</div>
                  <div>
                    Out: {r.checkOutAt ? new Date(r.checkOutAt).toLocaleString() : 'Active'}
                  </div>
                </div>
              ),
            },
            {
              key: 'duration',
              header: 'Net Worked',
              align: 'right',
              render: (r) => (
                <div className="font-mono text-xs font-semibold">
                  <div>{formatWorkedDuration(r.totalWorkedMinutes)}</div>
                  <div className="text-[11px] text-muted-foreground">
                    Break {r.totalBreakMinutes}m
                  </div>
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Audit',
              align: 'right',
              render: (r) =>
                canManageAttendance ? (
                  <Button size="sm" variant="ghost" onClick={() => openCorrection(r)}>
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Correct</span>
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                ),
            },
          ]}
        />
      </BentoCard>

      <ResponsiveModal
        open={Boolean(correctTarget)}
        onClose={() => setCorrectTarget(null)}
        title={`Correct Attendance: ${correctTarget?.staffName ?? ''}`}
        description="Requires an audit reason (minimum 5 characters) and updates total worked minutes cleanly."
      >
        <form onSubmit={(e) => void handleSaveCorrection(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold">Check-In Timestamp *</label>
              <Input
                required
                type="datetime-local"
                value={corrForm.checkInLocal}
                onChange={(e) =>
                  setCorrForm((p) => ({ ...p, checkInLocal: e.target.value }))
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Check-Out Timestamp</label>
              <Input
                type="datetime-local"
                value={corrForm.checkOutLocal}
                onChange={(e) =>
                  setCorrForm((p) => ({ ...p, checkOutLocal: e.target.value }))
                }
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold">Total Break Minutes</label>
            <Input
              type="number"
              min={0}
              max={480}
              value={corrForm.breakMinutes}
              onChange={(e) =>
                setCorrForm((p) => ({ ...p, breakMinutes: e.target.value }))
              }
            />
          </div>

          <div>
            <label className="text-xs font-semibold">Audit Correction Reason *</label>
            <Input
              required
              minLength={5}
              value={corrForm.reason}
              onChange={(e) => setCorrForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="e.g. Waiter forgot to punch out at closing"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCorrectTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.correctAttendance.isPending}>
              Save Correction
            </Button>
          </div>
        </form>
      </ResponsiveModal>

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
