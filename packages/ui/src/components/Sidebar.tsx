import * as React from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { BrandLogo } from './BrandLogo';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
}

export interface SidebarProps {
  items: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  footer?: React.ReactNode;
  subtitle?: string;
  className?: string;
}

export function Sidebar({
  items,
  activeId,
  onSelect,
  collapsed = false,
  onToggleCollapse,
  footer,
  subtitle = 'Emerald Command',
  className,
}: SidebarProps) {
  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'hidden shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-all duration-200 lg:flex',
        collapsed ? 'w-[76px]' : 'w-64',
        className
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo compact={collapsed} inverted subtitle={subtitle} />
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-emerald-200/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent',
                collapsed && 'justify-center px-2',
                active
                  ? 'bg-primary font-semibold text-primary-foreground shadow-subtle'
                  : 'text-emerald-100/80 hover:bg-sidebar-muted hover:text-white'
              )}
            >
              <span className="shrink-0">{item.icon}</span>
              {!collapsed ? (
                <>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.badge ? (
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold">
                      {item.badge}
                    </span>
                  ) : null}
                </>
              ) : null}
            </button>
          );
        })}
      </nav>

      {footer && !collapsed ? (
        <div className="border-t border-white/10 p-3">{footer}</div>
      ) : null}
    </aside>
  );
}
