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
  topbarRight?: React.ReactNode;
  onOpenCommandPalette?: () => void;
  onOpenNotifications?: () => void;
  unreadNotifications?: number;
  children: React.ReactNode;
  className?: string;
}

export function AppShell({
  navItems,
  activeNavId,
  onSelectNav,
  sidebarSubtitle,
  sidebarFooter,
  topbarLeft,
  topbarRight,
  onOpenCommandPalette,
  onOpenNotifications,
  unreadNotifications,
  children,
  className,
}: AppShellProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className={cn('flex min-h-screen bg-background text-foreground', className)}>
      <Sidebar
        items={navItems}
        activeId={activeNavId}
        onSelect={onSelectNav}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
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
          rightSlot={topbarRight}
        />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
