import * as React from 'react';
import { cn } from '@restropilot/utils';
import { Card, CardContent } from './Card';

export interface StatCardProps {
  title: string;
  value: string;
  hint?: string;
  delta?: string;
  deltaTone?: 'positive' | 'warning' | 'neutral';
  icon?: React.ReactNode;
  accent?: 'primary' | 'ember' | 'available' | 'info' | 'default';
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  title,
  value,
  hint,
  delta,
  deltaTone = 'neutral',
  icon,
  accent = 'default',
  onClick,
  className,
}: StatCardProps) {
  const deltaClass =
    deltaTone === 'positive'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
      : deltaTone === 'warning'
        ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
        : 'bg-muted text-muted-foreground';

  const iconTone =
    accent === 'ember'
      ? 'bg-orbit-ember/12 text-orbit-ember ring-1 ring-orbit-ember/20'
      : accent === 'available'
        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/20'
        : accent === 'info'
          ? 'bg-blue-500/12 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/20'
          : 'bg-primary/10 text-primary ring-1 ring-primary/20';

  return (
    <Card
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'group relative overflow-hidden shadow-subtle',
        onClick &&
          'cursor-pointer orbit-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            <p className="font-heading text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
              {value}
            </p>
          </div>
          {icon ? (
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105',
                iconTone
              )}
            >
              {icon}
            </div>
          ) : null}
        </div>
        {delta || hint ? (
          <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
            {delta ? (
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', deltaClass)}>
                {delta}
              </span>
            ) : (
              <span />
            )}
            {hint ? <span className="truncate text-[11px] text-muted-foreground">{hint}</span> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
