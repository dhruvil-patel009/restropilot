import { cn } from '@restropilot/utils';

export type StatusTone = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'emerald';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted/60 text-muted-foreground',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/70 dark:text-emerald-300',
  emerald:
    'border-primary/30 bg-primary/10 text-primary-dark dark:border-primary/40 dark:bg-primary/20 dark:text-primary-accent',
  warning:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/70 dark:text-amber-300',
  error:
    'border-red-200 bg-red-50 text-red-700 dark:border-red-800/70 dark:bg-red-950/70 dark:text-red-300',
  info: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/70 dark:text-blue-300',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-muted-foreground',
  success: 'bg-emerald-600 dark:bg-emerald-400',
  emerald: 'bg-primary',
  warning: 'bg-amber-500',
  error: 'bg-red-600',
  info: 'bg-blue-600',
};

export function StatusBadge({ label, tone = 'neutral', dot = true, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot ? (
        <span className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone])} aria-hidden="true" />
      ) : null}
      <span>{label}</span>
    </span>
  );
}
