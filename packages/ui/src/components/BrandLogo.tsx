import { cn } from '@restropilot/utils';

export interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  inverted?: boolean;
  className?: string;
}

/**
 * RestroPilot Orbit OS monogram: orbital ring + culinary cloche dome.
 * Driven strictly by theme CSS custom properties.
 */
export function BrandLogo({
  compact = false,
  subtitle = 'Orbit OS',
  inverted = false,
  className,
}: BrandLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border shadow-subtle transition-transform duration-200',
          inverted
            ? 'border-white/15 bg-[#071B36]'
            : 'border-primary/25 bg-[#071B36]'
        )}
      >
        <img
          src="/brand/head.png"
          alt="RestroPilot"
          className="h-7 w-7 object-contain"
        />
      </div>

      {!compact ? (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <p
              className={cn(
                'font-heading text-sm font-extrabold tracking-tight',
                inverted ? 'text-white' : 'text-foreground'
              )}
            >
              RestroPilot
            </p>
            <span
              className={cn(
                'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider',
                inverted
                  ? 'bg-primary/25 text-white/95'
                  : 'bg-primary/10 text-primary'
              )}
            >
              OS
            </span>
          </div>
          {subtitle ? (
            <p
              className={cn(
                'truncate text-[11px]',
                inverted ? 'text-slate-300/80' : 'text-muted-foreground'
              )}
            >
              {subtitle}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
