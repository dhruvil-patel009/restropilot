import * as React from 'react';
import { cn } from '@restropilot/utils';

export interface ChartDataPoint {
  label: string;
  value: number;
  formattedValue?: string;
  hint?: string;
}

export interface OrbitBarChartProps {
  data: readonly ChartDataPoint[];
  heightPx?: number;
  accent?: 'primary' | 'ember' | 'available';
  className?: string;
}

export function OrbitBarChart({
  data,
  heightPx = 180,
  accent = 'primary',
  className,
}: OrbitBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  const barGradient =
    accent === 'ember'
      ? 'from-orbit-ember to-amber-400'
      : accent === 'available'
        ? 'from-emerald-600 to-emerald-400'
        : 'from-primary to-primary-accent';

  return (
    <div className={cn('space-y-3', className)}>
      <div
        className="flex items-end justify-between gap-2 pt-2"
        style={{ height: `${heightPx}px` }}
        role="img"
        aria-label="Bar chart metrics"
      >
        {data.map((point, idx) => {
          const pct = point.value <= 0 ? 4 : Math.max(10, Math.round((point.value / maxVal) * 100));
          const active = hoveredIdx === idx;
          return (
            <div
              key={`${point.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              tabIndex={0}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 outline-none"
            >
              <span
                className={cn(
                  'font-mono text-[10px] font-semibold transition-colors tabular-nums',
                  active ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                {point.formattedValue ?? point.value}
              </span>
              <div className="flex h-full w-full items-end rounded-lg bg-muted/45 p-1">
                <div
                  className={cn(
                    'w-full rounded-md bg-gradient-to-t transition-all duration-300',
                    barGradient,
                    active && 'brightness-110 shadow-glow'
                  )}
                  style={{ height: `${pct}%` }}
                  title={`${point.label}: ${point.formattedValue ?? point.value}`}
                />
              </div>
              <span className="max-w-full truncate text-[11px] font-semibold text-foreground/85">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>

      {hoveredIdx !== null && data[hoveredIdx] ? (
        <div className="flex items-center justify-between rounded-lg border bg-muted/35 px-3 py-1.5 text-xs">
          <span className="font-semibold text-foreground">{data[hoveredIdx]!.label}</span>
          <span className="font-mono font-bold text-primary tabular-nums">
            {data[hoveredIdx]!.formattedValue ?? data[hoveredIdx]!.value}
            {data[hoveredIdx]!.hint ? ` · ${data[hoveredIdx]!.hint}` : ''}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export interface OrbitAreaChartProps {
  data: readonly ChartDataPoint[];
  heightPx?: number;
  className?: string;
}

export function OrbitAreaChart({
  data,
  heightPx = 176,
  className,
}: OrbitAreaChartProps) {
  const [activeIdx, setActiveIdx] = React.useState<number | null>(null);
  const gradId = React.useId().replace(/:/g, '');

  if (data.length === 0) return null;

  const width = 480;
  const height = 140;
  const padX = 16;
  const padY = 14;
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  const coords = data.map((d, idx) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (idx / (data.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((Math.max(0, d.value) / maxVal) * (height - padY * 2));
    return { x, y, point: d };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0]!.x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="relative w-full" style={{ height: `${heightPx}px` }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="Trend area chart"
        >
          <defs>
            <linearGradient id={`orbit-area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.32" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1].map((t) => {
            const yPos = padY + t * (height - padY * 2);
            return (
              <line
                key={t}
                x1={padX}
                y1={yPos}
                x2={width - padX}
                y2={yPos}
                stroke="hsl(var(--border))"
                strokeDasharray="3 4"
                strokeOpacity="0.55"
              />
            );
          })}

          <path d={areaPath} fill={`url(#orbit-area-${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {coords.map((c, idx) => (
            <g key={c.point.label}>
              <circle
                cx={c.x}
                cy={c.y}
                r={activeIdx === idx ? 5.5 : 3.5}
                fill={activeIdx === idx ? 'hsl(var(--orbit-ember))' : 'hsl(var(--card))'}
                stroke="hsl(var(--primary))"
                strokeWidth="2.2"
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            </g>
          ))}
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        {data.map((d, idx) => (
          <button
            key={d.label}
            type="button"
            onMouseEnter={() => setActiveIdx(idx)}
            onFocus={() => setActiveIdx(idx)}
            className={cn(
              'truncate rounded px-1 py-0.5 font-medium transition-colors',
              activeIdx === idx && 'bg-primary/12 text-foreground'
            )}
          >
            {d.label}
          </button>
        ))}
      </div>

      {activeIdx !== null && data[activeIdx] ? (
        <div className="flex items-center justify-between rounded-lg border bg-muted/35 px-3 py-1.5 text-xs">
          <span className="font-semibold text-foreground">{data[activeIdx]!.label}</span>
          <span className="font-mono font-bold text-primary tabular-nums">
            {data[activeIdx]!.formattedValue ?? data[activeIdx]!.value}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function OrbitDonutChart({
  segments,
  centerValue,
  centerLabel,
  className,
}: {
  segments: readonly DonutSegment[];
  centerValue: string;
  centerLabel: string;
  className?: string;
}) {
  const total = Math.max(
    1,
    segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)
  );
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row', className)}>
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
          <circle
            cx="55"
            cy="55"
            r={r}
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth="12"
          />
          {segments.map((seg) => {
            const pct = Math.max(0, seg.value) / total;
            const dash = pct * c;
            const el = (
              <circle
                key={seg.label}
                cx="55"
                cy="55"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="12"
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += dash;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-heading text-xl font-extrabold leading-none text-foreground tabular-nums">
            {centerValue}
          </span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="w-full space-y-2">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 font-medium text-foreground">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
              />
              {seg.label}
            </span>
            <span className="font-mono font-bold text-foreground tabular-nums">
              {seg.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
