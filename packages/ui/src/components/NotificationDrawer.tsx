import { Bell, CheckCheck, X } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { Button } from './Button';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  isRead: boolean;
}

export interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  items: NotificationItem[];
  onMarkAllRead?: () => void;
}

export function NotificationDrawer({
  open,
  onClose,
  title = 'Notifications',
  items,
  onMarkAllRead,
}: NotificationDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l bg-card text-card-foreground shadow-elevated">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-base font-bold">{title}</h2>
          </div>
          <div className="flex items-center gap-2">
            {onMarkAllRead ? (
              <Button variant="ghost" size="sm" onClick={onMarkAllRead}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark read</span>
              </Button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No notifications.</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={cn(
                  'rounded-lg border p-3 text-sm transition-colors',
                  item.isRead ? 'bg-background/60 opacity-75' : 'border-primary/30 bg-secondary/30'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">{item.title}</p>
                  <span className="text-[11px] text-muted-foreground">{item.timeLabel}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
