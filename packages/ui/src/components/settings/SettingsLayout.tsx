import * as React from 'react';
import { cn } from '@restropilot/utils';

export interface SettingsNavItem {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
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
  return (
    <nav aria-label="Business Studio settings" className={cn('space-y-1', className)}>
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active
                ? 'bg-primary font-semibold text-primary-foreground shadow-subtle'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {item.icon ? <span className="shrink-0">{item.icon}</span> : null}
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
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
        <div className="rounded-xl border bg-card p-3 shadow-subtle">{navigation}</div>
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
    <section className={cn('rounded-xl border bg-card p-5 shadow-subtle sm:p-6', className)}>
      <div className="flex flex-col justify-between gap-3 border-b pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-heading text-base font-bold text-foreground">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}
