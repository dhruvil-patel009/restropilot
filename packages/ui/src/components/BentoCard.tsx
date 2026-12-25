import * as React from 'react';
import { cn } from '@restropilot/utils';

export interface BentoGridProps extends React.HTMLAttributes<HTMLDivElement> {
  columns?: 2 | 3 | 4 | 12;
}

export function BentoGrid({
  columns = 12,
  className,
  children,
  ...props
}: BentoGridProps) {
  const colClass =
    columns === 2
      ? 'lg:grid-cols-2'
      : columns === 3
        ? 'lg:grid-cols-3'
        : columns === 4
          ? 'lg:grid-cols-4'
          : 'lg:grid-cols-12';

  return (
    <div className={cn('grid gap-4 sm:gap-5', colClass, className)} {...props}>
      {children}
    </div>
  );
}

export interface BentoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  highlight?: 'none' | 'primary' | 'ember' | 'available';
  interactive?: boolean;
}

export function BentoCard({
  title,
  description,
  badge,
  action,
  highlight = 'none',
  interactive = false,
  className,
  children,
  ...props
}: BentoCardProps) {
  const accentRing =
    highlight === 'primary'
      ? 'border-primary/30 bg-gradient-to-br from-primary/8 via-card to-card'
      : highlight === 'ember'
        ? 'border-orbit-ember/30 bg-gradient-to-br from-orbit-ember/8 via-card to-card'
        : highlight === 'available'
          ? 'border-orbit-available/30 bg-gradient-to-br from-orbit-available/8 via-card to-card'
          : 'border-border/80 bg-card';

  return (
    <section
      className={cn(
        'rounded-xl border text-card-foreground shadow-subtle',
        accentRing,
        interactive && 'orbit-card-interactive',
        className
      )}
      {...props}
    >
      {title || action || badge ? (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              {title ? (
                <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                  {title}
                </h2>
              ) : null}
              {badge}
            </div>
            {description ? (
              <p className="text-xs text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}
