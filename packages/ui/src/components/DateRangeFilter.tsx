import { Calendar } from 'lucide-react';
import { cn } from '@restropilot/utils';

export type DateRangePreset = 'today' | '7d' | '30d' | 'month';

export interface DateRangeFilterProps {
  value: DateRangePreset;
  onChange: (value: DateRangePreset) => void;
  className?: string;
}

const PRESETS: { value: DateRangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: 'month', label: 'This Month' },
];

export function DateRangeFilter({ value, onChange, className }: DateRangeFilterProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border bg-card p-1 shadow-subtle',
        className
      )}
      role="group"
      aria-label="Date range filter"
    >
      <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      {PRESETS.map((preset) => {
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
