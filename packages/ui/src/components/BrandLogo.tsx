import { cn } from '@restropilot/utils';

export interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  inverted?: boolean;
  className?: string;
}

/**
 * Original RestroPilot SVG mark combining a restaurant serving cloche
 * with a digital navigation/control compass motif.
 */
export function BrandLogo({
  compact = false,
  subtitle = 'Scan. Order. Serve. Pay.',
  inverted = false,
  className,
}: BrandLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border shadow-subtle',
          inverted
            ? 'border-emerald-400/30 bg-emerald-950/80 text-emerald-400'
            : 'border-primary/20 bg-emeraldDeep text-primary-accent'
        )}
      >
        <svg
          viewBox="0 0 32 32"
          className="h-5 w-5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Serving cloche dome */}
          <path
            d="M5 20.5C5 14.149 9.925 9 16 9C22.075 9 27 14.149 27 20.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Cloche top handle */}
          <circle cx="16" cy="6.5" r="1.8" fill="currentColor" />
          {/* Digital control / compass pointer inside cloche */}
          <path
            d="M16 12.8L18.4 17.6L16 16.5L13.6 17.6L16 12.8Z"
            fill="#16A34A"
            stroke="#4ADE80"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Platter base */}
          <path
            d="M3.5 23.5H28.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="24" cy="23.5" r="1.4" fill="#4ADE80" />
        </svg>
      </div>

      {!compact ? (
        <div className="min-w-0 leading-tight">
          <p
            className={cn(
              'font-heading text-sm font-bold tracking-tight',
              inverted ? 'text-white' : 'text-foreground'
            )}
          >
            RestroPilot
          </p>
          {subtitle ? (
            <p
              className={cn(
                'truncate text-[11px]',
                inverted ? 'text-emerald-200/80' : 'text-muted-foreground'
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
