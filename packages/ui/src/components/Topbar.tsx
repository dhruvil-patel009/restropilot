import * as React from 'react';
import { Bell, Maximize2, Menu, Minimize2, Search } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { ThemePresetSwitcher, ThemeToggle } from './ThemeToggle';

export interface TopbarProps {
  onOpenMobileNav?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenNotifications?: () => void;
  unreadNotifications?: number;
  leftSlot?: React.ReactNode;
  quickActionsSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  showFullscreenToggle?: boolean;
  className?: string;
}

export function Topbar({
  onOpenMobileNav,
  onOpenCommandPalette,
  onOpenNotifications,
  unreadNotifications = 0,
  leftSlot,
  quickActionsSlot,
  rightSlot,
  showFullscreenToggle = true,
  className,
}: TopbarProps) {
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (typeof document === 'undefined') return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore browser permission block on non-gesture calls
    }
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-16 items-center justify-between gap-2.5 border-b border-border/80 bg-card/85 px-4 backdrop-blur-md sm:px-6',
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {onOpenMobileNav ? (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="rounded-lg border bg-card p-2 text-foreground shadow-subtle hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        {leftSlot}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        {quickActionsSlot ? (
          <div className="hidden items-center gap-1.5 xl:flex">{quickActionsSlot}</div>
        ) : null}

        {onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background/80 px-2.5 text-xs text-muted-foreground shadow-subtle transition-colors hover:border-primary/40 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3"
          >
            <Search className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="hidden sm:inline">Search or jump...</span>
            <kbd className="hidden rounded border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold md:inline">
              Ctrl K
            </kbd>
          </button>
        ) : null}

        {onOpenNotifications ? (
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Open notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border bg-card text-foreground shadow-subtle transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadNotifications > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orbit-ember px-1 font-mono text-[10px] font-bold text-white shadow-sm">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            ) : null}
          </button>
        ) : null}

        {showFullscreenToggle && typeof document !== 'undefined' && typeof document.documentElement?.requestFullscreen === 'function' ? (
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen mode' : 'Enter POS fullscreen mode'}
            title={isFullscreen ? 'Exit fullscreen' : 'POS Fullscreen'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg border bg-card text-muted-foreground shadow-subtle transition-colors hover:border-primary/40 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}

        <ThemePresetSwitcher />
        <ThemeToggle />
        {rightSlot}
      </div>
    </header>
  );
}
