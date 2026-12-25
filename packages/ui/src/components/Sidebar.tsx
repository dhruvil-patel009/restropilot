import * as React from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { BrandLogo } from './BrandLogo';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  group?: string;
  shortcut?: string;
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
  subtitle = 'Orbit OS',
  className,
}: SidebarProps) {
  const sections = React.useMemo(() => {
    const map = new Map<string, NavItem[]>();
    for (const item of items) {
      const grp = item.group ?? 'Workspace';
      const arr = map.get(grp) ?? [];
      arr.push(item);
      map.set(grp, arr);
    }
    return Array.from(map.entries());
  }, [items]);

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'hidden shrink-0 flex-col border-r border-white/10 bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex',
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
            className="rounded-lg p-1.5 text-slate-300/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {sections.map(([groupName, groupItems]) => (
          <div key={groupName} className="space-y-1">
            {!collapsed && sections.length > 1 ? (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400/80">
                {groupName}
              </p>
            ) : null}
            {groupItems.map((item) => {
              const active = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent',
                    collapsed && 'justify-center px-2',
                    active
                      ? 'bg-primary font-semibold text-primary-foreground shadow-glow'
                      : 'text-slate-300/85 hover:bg-sidebar-muted hover:text-white'
                  )}
                >
                  {active && !collapsed ? (
                    <span
                      aria-hidden="true"
                      className="absolute -left-1.5 h-5 w-1 rounded-full bg-orbit-ember"
                    />
                  ) : null}
                  <span className="shrink-0 transition-transform duration-150 group-hover:scale-105">
                    {item.icon}
                  </span>
                  {!collapsed ? (
                    <>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.badge ? (
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-white/10 text-slate-200'
                          )}
                        >
                          {item.badge}
                        </span>
                      ) : item.shortcut ? (
                        <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[9px] text-slate-300 xl:inline">
                          {item.shortcut}
                        </kbd>
                      ) : null}
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {footer && !collapsed ? (
        <div className="border-t border-white/10 p-3">{footer}</div>
      ) : null}
    </aside>
  );
}
