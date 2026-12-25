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
          'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border shadow-subtle transition-transform duration-200',
          inverted
            ? 'border-white/15 bg-gradient-to-br from-primary/35 via-sidebar-muted to-sidebar text-white'
            : 'border-primary/25 bg-gradient-to-br from-primary/15 via-card to-secondary text-primary'
        )}
      >
        <svg
          viewBox="0 0 32 32"
          className="h-5 w-5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Orbit arc */}
          <ellipse
            cx="16"
            cy="16.5"
            rx="12.5"
            ry="8.2"
            transform="rotate(-18 16 16.5)"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeDasharray="3 2.5"
          />
          {/* Serving cloche dome */}
          <path
            d="M7 20C7 14.477 11.03 10 16 10C20.97 10 25 14.477 25 20"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="16" cy="7.5" r="1.7" fill="currentColor" />
          {/* Orbit satellite ember dot */}
          <circle cx="25.5" cy="11.5" r="2.1" fill="hsl(var(--orbit-ember))" />
          {/* Platter line */}
          <path
            d="M5 23H27"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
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
