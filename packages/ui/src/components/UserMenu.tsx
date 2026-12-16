import { Shield } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface UserMenuProps {
  name: string;
  roleLabel: string;
  className?: string;
}

export function UserMenu({ name, roleLabel, className }: UserMenuProps) {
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
      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emeraldDeep font-heading text-xs font-bold text-primary-accent">
        {initials || 'RP'}
      </div>
      <div className="hidden text-left leading-tight sm:block">
        <p className="text-xs font-semibold text-foreground">{name}</p>
        <p className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
          <Shield className="h-2.5 w-2.5 text-primary" aria-hidden="true" />
          {roleLabel}
        </p>
      </div>
    </div>
  );
}
