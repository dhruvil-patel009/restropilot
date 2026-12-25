import * as React from 'react';
import { cn } from '@restropilot/utils';
import { MobileNavigation } from './MobileNavigation';
import { Sidebar, type NavItem } from './Sidebar';
import { Topbar } from './Topbar';

export interface AppShellProps {
  navItems: NavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  sidebarSubtitle?: string;
  sidebarFooter?: React.ReactNode;
  topbarLeft?: React.ReactNode;
  quickActionsSlot?: React.ReactNode;
  topbarRight?: React.ReactNode;
  onOpenCommandPalette?: () => void;
  onOpenNotifications?: () => void;
  unreadNotifications?: number;
  showFullscreenToggle?: boolean;
  children: React.ReactNode;
  className?: string;
}

const SIDEBAR_STORAGE_KEY = 'restropilot-orbit-sidebar-collapsed';

export function AppShell({
  navItems,
  activeNavId,
  onSelectNav,
  sidebarSubtitle,
  sidebarFooter,
  topbarLeft,
  quickActionsSlot,
  topbarRight,
  onOpenCommandPalette,
  onOpenNotifications,
  unreadNotifications,
  showFullscreenToggle = true,
  children,
  className,
}: AppShellProps) {
  const [collapsed, setCollapsed] = React.useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      }
      return next;
    });
  };

  return (
    <div className={cn('orbit-surface flex min-h-screen bg-background text-foreground', className)}>
      <Sidebar
        items={navItems}
        activeId={activeNavId}
        onSelect={onSelectNav}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        subtitle={sidebarSubtitle}
        footer={sidebarFooter}
      />

      <MobileNavigation
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        items={navItems}
        activeId={activeNavId}
        onSelect={onSelectNav}
        subtitle={sidebarSubtitle}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenMobileNav={() => setMobileOpen(true)}
          onOpenCommandPalette={onOpenCommandPalette}
          onOpenNotifications={onOpenNotifications}
          unreadNotifications={unreadNotifications}
          leftSlot={topbarLeft}
          quickActionsSlot={quickActionsSlot}
          rightSlot={topbarRight}
          showFullscreenToggle={showFullscreenToggle}
        />
        <main className="animate-orbit-enter min-w-0 flex-1 p-3.5 sm:p-5 lg:p-7">
          {children}
        </main>
      </div>
    </div>
  );
}
