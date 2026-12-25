import * as React from 'react';
import { cn } from '@restropilot/utils';

export interface OrbitTabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface OrbitTabsProps {
  tabs: readonly OrbitTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function OrbitTabs({
  tabs,
  activeId,
  onSelect,
  ariaLabel = 'Section navigation',
  className,
}: OrbitTabsProps) {
  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        'no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-xl border border-border/80 bg-card/85 p-1.5 shadow-subtle backdrop-blur-xs',
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            disabled={tab.disabled}
            onClick={() => onSelect(tab.id)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:text-sm',
              active
                ? 'bg-primary text-primary-foreground shadow-glow'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            )}
          >
            {tab.icon ? <span className="shrink-0">{tab.icon}</span> : null}
            <span>{tab.label}</span>
            {tab.badge !== undefined && Number(tab.badge) !== 0 ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-primary/12 text-primary'
                )}
              >
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
