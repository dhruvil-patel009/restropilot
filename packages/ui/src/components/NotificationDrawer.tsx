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
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="animate-orbit-drawer relative z-10 flex h-full w-full max-w-md flex-col border-l bg-card text-card-foreground shadow-elevated">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading text-base font-bold">{title}</h2>
              <p className="text-[11px] text-muted-foreground">Live operations feed</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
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
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {items.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No live alerts.</p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={cn(
                  'rounded-xl border p-3.5 text-sm transition-colors',
                  item.isRead
                    ? 'bg-background/50 opacity-75'
                    : 'border-primary/30 bg-primary/8 shadow-subtle'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!item.isRead ? (
                      <span className="h-2 w-2 rounded-full bg-orbit-ember" aria-hidden="true" />
                    ) : null}
                    <p className="font-semibold text-foreground">{item.title}</p>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    {item.timeLabel}
                  </span>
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
