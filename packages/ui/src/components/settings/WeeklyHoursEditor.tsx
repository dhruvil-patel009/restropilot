import { Copy, Plus, Trash2 } from 'lucide-react';
import type { OperatingDaySchedule, TimeInterval } from '@restropilot/types';
import { Button } from '../Button';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

export interface TimeIntervalEditorProps {
  intervals: TimeInterval[];
  disabled?: boolean;
  onChange: (next: TimeInterval[]) => void;
}

export function TimeIntervalEditor({
  intervals,
  disabled = false,
  onChange,
}: TimeIntervalEditorProps) {
  const updateInterval = (idx: number, field: 'open' | 'close', val: string) => {
    const next = intervals.map((iv, i) => (i === idx ? { ...iv, [field]: val } : iv));
    onChange(next);
  };

  const addInterval = () => {
    onChange([...intervals, { open: '18:00', close: '23:00' }]);
  };

  const removeInterval = (idx: number) => {
    onChange(intervals.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      {intervals.map((iv, idx) => {
        const isOvernight = iv.close <= iv.open;
        return (
          <div key={idx} className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              aria-label={`Opening time ${idx + 1}`}
              value={iv.open}
              disabled={disabled}
              onChange={(e) => updateInterval(idx, 'open', e.target.value)}
              className="h-8 rounded-md border bg-background px-2 text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <input
              type="time"
              aria-label={`Closing time ${idx + 1}`}
              value={iv.close}
              disabled={disabled}
              onChange={(e) => updateInterval(idx, 'close', e.target.value)}
              className="h-8 rounded-md border bg-background px-2 text-xs"
            />
            {isOvernight ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Overnight (+1d)
              </span>
            ) : null}
            {intervals.length > 1 ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeInterval(idx)}
                aria-label="Remove interval"
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        );
      })}
      <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={addInterval} className="h-7 px-2 text-xs">
        <Plus className="h-3 w-3" />
        <span>Add interval</span>
      </Button>
    </div>
  );
}

export interface WeeklyHoursEditorProps {
  schedule: OperatingDaySchedule[];
  disabled?: boolean;
  onChange: (next: OperatingDaySchedule[]) => void;
}

export function WeeklyHoursEditor({ schedule, disabled = false, onChange }: WeeklyHoursEditorProps) {
  const updateDay = (dayOfWeek: number, patch: Partial<OperatingDaySchedule>) => {
    onChange(
      schedule.map((d) =>
        d.dayOfWeek === dayOfWeek
          ? {
              ...d,
              ...patch,
              intervals:
                patch.isOpen && d.intervals.length === 0
                  ? [{ open: '09:00', close: '22:00' }]
                  : patch.intervals ?? d.intervals,
            }
          : d
      )
    );
  };

  const copyMondayToAll = () => {
    const mon = schedule.find((d) => d.dayOfWeek === 0);
    if (!mon) return;
    onChange(
      schedule.map((d) => ({
        ...d,
        isOpen: mon.isOpen,
        intervals: mon.intervals.map((iv) => ({ ...iv })),
      }))
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={copyMondayToAll}>
          <Copy className="h-3.5 w-3.5" />
          <span>Copy Monday to all days</span>
        </Button>
      </div>

      <div className="divide-y rounded-xl border bg-background">
        {schedule.map((day) => (
          <div key={day.dayOfWeek} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-start sm:justify-between">
            <label className="flex min-w-[140px] items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={day.isOpen}
                disabled={disabled}
                onChange={(e) => updateDay(day.dayOfWeek, { isOpen: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <span>{DAY_NAMES[day.dayOfWeek] ?? `Day ${day.dayOfWeek}`}</span>
            </label>

            {day.isOpen ? (
              <TimeIntervalEditor
                intervals={day.intervals}
                disabled={disabled}
                onChange={(intervals) => updateDay(day.dayOfWeek, { intervals })}
              />
            ) : (
              <span className="text-xs font-medium text-muted-foreground">Closed</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
