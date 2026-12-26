import { Moon, Plus, X } from 'lucide-react';
import type {
  StaffProfileRecord,
  StaffShiftAssignmentRecord,
} from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { StatusBadge } from '../StatusBadge';

export interface ShiftCalendarGridProps {
  dates: readonly string[];
  profiles: readonly StaffProfileRecord[];
  assignments: readonly StaffShiftAssignmentRecord[];
  canManage?: boolean;
  onQuickAssign?: (userId: string, shiftDate: string) => void;
  onSelectAssignment?: (assignment: StaffShiftAssignmentRecord) => void;
  onCancelAssignment?: (assignment: StaffShiftAssignmentRecord) => void;
  className?: string;
}

export function ShiftCalendarGrid({
  dates,
  profiles,
  assignments,
  canManage = false,
  onQuickAssign,
  onSelectAssignment,
  onCancelAssignment,
  className,
}: ShiftCalendarGridProps) {
  return (
    <div
      className={cn(
        'overflow-x-auto rounded-2xl border border-border/80 bg-card shadow-subtle',
        className
      )}
    >
      <table className="min-w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-border/80 bg-muted/35">
            <th className="sticky left-0 z-10 min-w-44 bg-muted/95 px-4 py-3 font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground backdrop-blur">
              Team Member
            </th>
            {dates.map((ymd) => (
              <th
                key={ymd}
                className="min-w-36 px-3 py-3 text-center font-mono text-xs font-bold text-foreground"
              >
                {ymd}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {profiles.map((prof) => (
            <tr key={prof.userId} className="hover:bg-muted/20">
              <td className="sticky left-0 z-10 bg-card/95 px-4 py-3 backdrop-blur">
                <p className="font-heading text-sm font-bold text-foreground">
                  {prof.displayName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {prof.department} · {prof.employeeCode}
                </p>
              </td>
              {dates.map((ymd) => {
                const cellItems = assignments.filter(
                  (a) =>
                    a.userId === prof.userId &&
                    a.shiftDate === ymd &&
                    a.status !== 'CANCELLED'
                );
                return (
                  <td key={ymd} className="align-top p-2">
                    <div className="space-y-1.5">
                      {cellItems.map((a) => (
                        <div
                          key={a.id}
                          className="group relative rounded-xl border p-2 text-[11px] transition-colors hover:border-primary/50"
                          style={{
                            borderLeftWidth: '4px',
                            borderLeftColor: a.colorHex ?? '#8B5CF6',
                          }}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => onSelectAssignment?.(a)}
                              className="text-left font-bold text-foreground hover:text-primary"
                            >
                              {a.shiftName ?? 'Shift'}
                            </button>
                            {canManage &&
                            onCancelAssignment &&
                            (a.status === 'SCHEDULED' || a.status === 'IN_PROGRESS') ? (
                              <button
                                type="button"
                                aria-label={`Cancel ${a.shiftName ?? 'shift'} on ${ymd}`}
                                onClick={() => onCancelAssignment(a)}
                                className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            ) : null}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-[10px] text-muted-foreground">
                            <span>
                              {a.startTime ?? '--:--'}–{a.endTime ?? '--:--'}
                            </span>
                            {a.isOvernight ? (
                              <span
                                title="Overnight shift"
                                className="inline-flex items-center gap-0.5 rounded bg-indigo-500/15 px-1 text-indigo-600 dark:text-indigo-300"
                              >
                                <Moon className="h-2.5 w-2.5" />
                                +1d
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-1">
                            <StatusBadge
                              label={a.status.replace('_', ' ')}
                              tone={
                                a.status === 'IN_PROGRESS'
                                  ? 'success'
                                  : a.status === 'COMPLETED'
                                    ? 'info'
                                    : 'neutral'
                              }
                              dot={false}
                            />
                          </div>
                        </div>
                      ))}

                      {canManage && onQuickAssign && prof.employmentStatus === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => onQuickAssign(prof.userId, ymd)}
                          aria-label={`Assign shift to ${prof.displayName} on ${ymd}`}
                          className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border/70 py-1 text-[11px] font-semibold text-muted-foreground hover:border-primary hover:text-primary"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Assign</span>
                        </button>
                      ) : null}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
