import * as React from 'react';
import { cn } from '@restropilot/utils';

export interface SettingsNavItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  group?: string;
}

export interface SettingsNavigationProps {
  items: SettingsNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function SettingsNavigation({
  items,
  activeId,
  onSelect,
  className,
}: SettingsNavigationProps) {
  const groups = React.useMemo(() => {
    const map = new Map<string, SettingsNavItem[]>();
    for (const item of items) {
      const grp = item.group ?? 'Configuration';
      const arr = map.get(grp) ?? [];
      arr.push(item);
      map.set(grp, arr);
    }
    return Array.from(map.entries());
  }, [items]);

  return (
    <nav aria-label="Business Studio settings" className={cn('space-y-4', className)}>
      {groups.map(([groupName, groupItems]) => (
        <div key={groupName} className="space-y-1">
          {groups.length > 1 ? (
            <p className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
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
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-primary font-semibold text-primary-foreground shadow-glow'
                    : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                )}
              >
                {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export interface SettingsLayoutProps {
  navigation: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SettingsLayout({ navigation, children, className }: SettingsLayoutProps) {
  return (
    <div className={cn('grid gap-6 lg:grid-cols-12', className)}>
      <aside className="lg:col-span-3">
        <div className="sticky top-20 rounded-2xl border border-border/80 bg-card p-3 shadow-subtle">
          {navigation}
        </div>
      </aside>
      <div className="min-w-0 space-y-6 lg:col-span-9">{children}</div>
    </div>
  );
}

export interface SettingsSectionProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SettingsSection({
  title,
  description,
  action,
  children,
  className,
}: SettingsSectionProps) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-border/80 bg-card p-5 shadow-subtle sm:p-6',
        className
      )}
    >
      <div className="flex flex-col justify-between gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-base font-bold text-foreground sm:text-lg">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}
