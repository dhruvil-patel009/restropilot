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
  subtitle = 'Emerald Command',
}: MobileNavigationProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div className="relative flex w-72 max-w-[85vw] flex-col bg-sidebar text-sidebar-foreground shadow-elevated">
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <BrandLogo inverted subtitle={subtitle} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-emerald-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map((item) => {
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
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                  active
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'text-emerald-100/80 hover:bg-sidebar-muted hover:text-white'
                )}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="flex-1 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
