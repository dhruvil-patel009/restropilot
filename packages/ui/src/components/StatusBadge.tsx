import { cn } from '@restropilot/utils';

export type StatusTone = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'emerald' | 'ember';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted/60 text-muted-foreground',
  success:
    'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  emerald:
    'border-primary/25 bg-primary/10 text-primary dark:border-primary/35 dark:bg-primary/15 dark:text-primary-accent',
  warning:
    'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300',
  error:
    'border-red-500/25 bg-red-500/10 text-red-700 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300',
  info: 'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:border-blue-400/30 dark:bg-blue-500/15 dark:text-blue-300',
  ember:
    'border-orbit-ember/35 bg-orbit-ember/12 text-orbit-ember',
};

const DOT_CLASSES: Record<StatusTone, string> = {
  neutral: 'bg-muted-foreground',
  success: 'bg-emerald-500',
  emerald: 'bg-primary',
  warning: 'bg-amber-500',
  error: 'bg-red-500',
  info: 'bg-blue-500',
  ember: 'bg-orbit-ember',
};

export function StatusBadge({
  label,
  tone = 'neutral',
  dot = true,
  pulse = false,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        TONE_CLASSES[tone],
        className
      )}
    >
      {dot ? (
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          {pulse ? (
            <span
              className={cn(
                'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
                DOT_CLASSES[tone]
              )}
            />
          ) : null}
          <span className={cn('relative inline-flex h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone])} />
        </span>
      ) : null}
      <span>{label}</span>
    </span>
  );
}
