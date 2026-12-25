import { CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import { cn } from '@restropilot/utils';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastProps {
  title: string;
  description?: string;
  tone?: ToastTone;
  onClose?: () => void;
  className?: string;
}

const TONE_MAP: Record<ToastTone, { border: string; icon: typeof Info; iconColor: string }> = {
  info: { border: 'border-info/35', icon: Info, iconColor: 'text-info' },
  success: { border: 'border-primary/35', icon: CheckCircle2, iconColor: 'text-primary' },
  warning: { border: 'border-warning/35', icon: AlertTriangle, iconColor: 'text-warning' },
  error: { border: 'border-destructive/35', icon: AlertTriangle, iconColor: 'text-destructive' },
};

export function Toast({ title, description, tone = 'info', onClose, className }: ToastProps) {
  const { border, icon: Icon, iconColor } = TONE_MAP[tone];

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'animate-orbit-enter flex w-full max-w-sm items-start gap-3 rounded-xl border bg-card/95 p-3.5 text-card-foreground shadow-elevated backdrop-blur-md',
        border,
        className
      )}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
