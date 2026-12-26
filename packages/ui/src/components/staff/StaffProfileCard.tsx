import { Briefcase, Clock, Table2 } from 'lucide-react';
import type { StaffProfileRecord } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { StatusBadge } from '../StatusBadge';
import {
  EmploymentStatusBadge,
  StaffAvailabilityBadge,
  StaffDepartmentBadge,
} from './StaffStatusBadges';

export interface StaffProfileCardProps {
  profile: StaffProfileRecord;
  roleLabel: string;
  assignedTablesCount?: number;
  currentShiftLabel?: string | null;
  onSelect?: (profile: StaffProfileRecord) => void;
  actions?: React.ReactNode;
  className?: string;
}

export function StaffProfileCard({
  profile,
  roleLabel,
  assignedTablesCount = 0,
  currentShiftLabel,
  onSelect,
  actions,
  className,
}: StaffProfileCardProps) {
  const initials = profile.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'ST';

  return (
    <article
      className={cn(
        'orbit-card-interactive flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 text-card-foreground shadow-subtle',
        profile.employmentStatus !== 'ACTIVE' && 'opacity-75',
        className
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/12 font-heading text-sm font-extrabold text-primary">
              {initials}
            </div>
            <div className="min-w-0">
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(profile)}
                  className="truncate text-left font-heading text-base font-bold text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline"
                >
                  {profile.displayName}
                </button>
              ) : (
                <h3 className="truncate font-heading text-base font-bold text-foreground">
                  {profile.displayName}
                </h3>
              )}
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span className="font-mono text-[11px] font-semibold">{profile.employeeCode}</span>
                <span>·</span>
                <span>{roleLabel}</span>
              </div>
            </div>
          </div>

          <StaffAvailabilityBadge status={profile.availabilityStatus} />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <StaffDepartmentBadge department={profile.department} />
          <EmploymentStatusBadge status={profile.employmentStatus} />
          {profile.jobTitle ? (
            <StatusBadge label={profile.jobTitle} tone="neutral" dot={false} />
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/60 bg-muted/25 p-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Table2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="font-semibold text-foreground">{assignedTablesCount}</span>
            <span>Table(s)</span>
          </div>
          <div className="flex items-center gap-1.5 truncate text-muted-foreground">
            {currentShiftLabel ? (
              <>
                <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                <span className="truncate font-medium text-foreground">{currentShiftLabel}</span>
              </>
            ) : (
              <>
                <Briefcase className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                <span>No active shift</span>
              </>
            )}
          </div>
        </div>
      </div>

      {actions ? (
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
          {actions}
        </div>
      ) : null}
    </article>
  );
}
