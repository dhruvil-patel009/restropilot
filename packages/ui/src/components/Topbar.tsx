import * as React from 'react';
import { Bell, Menu, Search } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { ThemeToggle } from './ThemeToggle';

export interface TopbarProps {
  onOpenMobileNav?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenNotifications?: () => void;
  unreadNotifications?: number;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function Topbar({
  onOpenMobileNav,
  onOpenCommandPalette,
  onOpenNotifications,
  unreadNotifications = 0,
  leftSlot,
  rightSlot,
  className,
}: TopbarProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur-sm sm:px-6',
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {onOpenMobileNav ? (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="rounded-lg border p-2 text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        {leftSlot}
      </div>

      <div className="flex items-center gap-2">
        {onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Quick jump...</span>
            <kbd className="hidden rounded border bg-card px-1.5 py-0.5 text-[10px] font-semibold md:inline">
              Ctrl K
            </kbd>
          </button>
        ) : null}

        {onOpenNotifications ? (
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Open notifications"
            className="relative rounded-lg border bg-card p-2 text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadNotifications > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {unreadNotifications}
              </span>
            ) : null}
          </button>
        ) : null}

        <ThemeToggle />
        {rightSlot}
      </div>
    </header>
  );
}
