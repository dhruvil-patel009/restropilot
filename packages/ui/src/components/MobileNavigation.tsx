import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@restropilot/utils';
import { BrandLogo } from './BrandLogo';
import type { NavItem } from './Sidebar';

export interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
  items: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  subtitle?: string;
}

export function MobileNavigation({
  open,
  onClose,
  items,
  activeId,
  onSelect,
  subtitle = 'Orbit OS',
}: MobileNavigationProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} aria-hidden="true" />
      <div className="animate-orbit-enter relative flex w-72 max-w-[85vw] flex-col border-r border-white/10 bg-sidebar text-sidebar-foreground shadow-elevated">
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <BrandLogo inverted subtitle={subtitle} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3.5">
          {sections.map(([groupName, groupItems]) => (
            <div key={groupName} className="space-y-1">
              {sections.length > 1 ? (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {groupName}
                </p>
              ) : null}
              {groupItems.map((item) => {
                const active = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      onClose();
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors',
                      active
                        ? 'bg-primary font-semibold text-primary-foreground shadow-glow'
                        : 'text-slate-300 hover:bg-sidebar-muted hover:text-white'
                    )}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10px] font-semibold">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
