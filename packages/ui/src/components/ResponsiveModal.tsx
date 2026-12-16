import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface ResponsiveModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function ResponsiveModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: ResponsiveModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full max-w-lg rounded-t-2xl border bg-card p-5 text-card-foreground shadow-elevated sm:rounded-xl',
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b pb-3">
          <div>
            <h2 className="font-heading text-lg font-bold">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">{children}</div>
        {footer ? <div className="mt-5 flex justify-end gap-2 border-t pt-3">{footer}</div> : null}
      </div>
    </div>
  );
}
