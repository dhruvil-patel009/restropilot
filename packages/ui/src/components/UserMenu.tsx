import { LogOut, Shield } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface UserMenuProps {
  name: string;
  email?: string | null;
  roleLabel: string;
  onSignOut?: () => void;
  signOutDisabled?: boolean;
  className?: string;
}

export function UserMenu({
  name,
  email,
  roleLabel,
  onSignOut,
  signOutDisabled = false,
  className,
}: UserMenuProps) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2.5 rounded-lg border bg-card px-2.5 py-1.5 shadow-subtle',
        className
      )}
    >
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emeraldDeep font-heading text-xs font-bold text-primary-accent">
        {initials || 'RP'}
      </div>
      <div className="hidden text-left leading-tight sm:block">
        <p className="max-w-[140px] truncate text-xs font-semibold text-foreground">{name}</p>
        <p className="inline-flex max-w-[140px] items-center gap-1 truncate text-[10px] text-muted-foreground">
          <Shield className="h-2.5 w-2.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">{email || roleLabel}</span>
        </p>
      </div>
      {onSignOut ? (
        <button
          type="button"
          onClick={onSignOut}
          disabled={signOutDisabled}
          aria-label="Sign out"
          title="Sign out"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
