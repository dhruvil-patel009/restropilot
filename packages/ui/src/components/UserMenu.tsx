import * as React from 'react';
import { ChevronDown, LogOut, Shield } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface UserMenuProps {
  name: string;
  email?: string | null;
  roleLabel: string;
  onSignOut?: () => void;
  onOpenSettings?: () => void;
  signOutDisabled?: boolean;
  className?: string;
}

export function UserMenu({
  name,
  email,
  roleLabel,
  onSignOut,
  onOpenSettings,
  signOutDisabled = false,
  className,
}: UserMenuProps) {
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div ref={menuRef} className={cn('relative inline-flex items-center gap-1', className)}>
      <div className="inline-flex items-center gap-2 rounded-lg border bg-card px-2 py-1 shadow-subtle">
        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          aria-expanded={open}
          aria-label="Account profile menu"
          className="inline-flex items-center gap-2 rounded-md px-0.5 py-0.5 text-left transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-dark font-heading text-xs font-extrabold text-primary-foreground">
            {initials || 'RP'}
          </div>
          <div className="hidden text-left leading-tight sm:block">
            <p className="max-w-[130px] truncate text-xs font-semibold text-foreground">{name}</p>
            <p className="inline-flex max-w-[130px] items-center gap-1 truncate text-[10px] text-muted-foreground">
              <Shield className="h-2.5 w-2.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">{roleLabel}</span>
            </p>
          </div>
          <ChevronDown className="hidden h-3 w-3 text-muted-foreground sm:block" aria-hidden="true" />
        </button>

        {onSignOut ? (
          <button
            type="button"
            onClick={onSignOut}
            disabled={signOutDisabled}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label="User session profile"
          className="animate-orbit-enter absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border bg-card p-3 text-card-foreground shadow-elevated"
        >
          <p className="text-xs font-bold text-foreground">{name}</p>
          {email ? <p className="truncate text-[11px] text-muted-foreground">{email}</p> : null}
          <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
            <Shield className="h-2.5 w-2.5" aria-hidden="true" />
            <span>{roleLabel}</span>
          </div>

          <div className="mt-3 space-y-1 border-t pt-2">
            {onOpenSettings ? (
              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  setOpen(false);
                }}
                className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Workspace &amp; Appearance
              </button>
            ) : null}
            {onSignOut ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSignOut();
                }}
                disabled={signOutDisabled}
                className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
