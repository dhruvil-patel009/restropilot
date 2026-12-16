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
  className?: string;
}

export function StatCard({
  title,
  value,
  hint,
  delta,
  deltaTone = 'neutral',
  icon,
  className,
}: StatCardProps) {
  const deltaClass =
    deltaTone === 'positive'
      ? 'text-primary dark:text-primary-accent'
      : deltaTone === 'warning'
        ? 'text-warning'
        : 'text-muted-foreground';

  return (
    <Card className={cn('shadow-subtle', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            <p className="font-heading text-2xl font-bold tracking-tight text-foreground">
              {value}
            </p>
          </div>
          {icon ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              {icon}
            </div>
          ) : null}
        </div>
        {delta || hint ? (
          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            {delta ? <span className={cn('font-semibold', deltaClass)}>{delta}</span> : <span />}
            {hint ? <span className="truncate text-muted-foreground">{hint}</span> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
