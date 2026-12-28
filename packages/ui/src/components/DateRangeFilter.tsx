import { Calendar } from 'lucide-react';
import { cn } from '@restropilot/utils';

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'week'
  | 'month'
  | 'prev_month'
  | 'fy'
  | 'custom';

export interface DateRangeFilterProps {
  value: DateRangePreset;
  onChange: (value: DateRangePreset) => void;
  presets?: DateRangePreset[];
  className?: string;
}

const ALL_PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'prev_month', label: 'Prev Month' },
  { value: 'fy', label: 'FY' },
  { value: 'custom', label: 'Custom' },
];

const DEFAULT_PRESETS: DateRangePreset[] = ['today', '7d', '30d', 'month'];

export function DateRangeFilter({
  value,
  onChange,
  presets = DEFAULT_PRESETS,
  className,
}: DateRangeFilterProps) {
  const visiblePresets = ALL_PRESETS.filter((p) => presets.includes(p.value));
  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-lg border bg-card p-1 shadow-subtle',
        className
      )}
      role="group"
      aria-label="Date range filter"
    >
      <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      {visiblePresets.map((preset) => {
        const active = value === preset.value;
        return (
          <button
            key={preset.value}
            type="button"
            onClick={() => onChange(preset.value)}
            aria-pressed={active}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
