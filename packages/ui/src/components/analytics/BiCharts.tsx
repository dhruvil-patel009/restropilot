import * as React from 'react';
import { Table2, TrendingUp } from 'lucide-react';
import { cn } from '@restropilot/utils';

export interface TrendPoint {
  label: string;
  value: number;
  previousValue?: number;
  formattedValue?: string;
  formattedPrevious?: string;
}

export interface TrendAreaChartProps {
  data: TrendPoint[];
  height?: number;
  showComparison?: boolean;
  valueFormatter?: (val: number) => string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Accessible SVG Trend Area & Comparison Chart with keyboard-accessible table toggle.
 */
export function TrendAreaChart({
  data,
  height = 220,
  showComparison = true,
  valueFormatter = (v) => String(v),
  ariaLabel = 'Trend chart',
  className,
}: TrendAreaChartProps) {
  const [showTable, setShowTable] = React.useState(false);
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
        No data points for selected period.
      </div>
    );
  }

  const width = 640;
  const padX = 28;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const allValues = data.flatMap((d) =>
    showComparison && typeof d.previousValue === 'number' ? [d.value, d.previousValue] : [d.value]
  );
  const maxVal = Math.max(...allValues, 1);

  const getX = (idx: number) =>
    data.length === 1 ? padX + plotW / 2 : padX + (idx / (data.length - 1)) * plotW;
  const getY = (val: number) => padY + plotH - (val / maxVal) * plotH;

  const currentPoints = data.map((d, i) => `${getX(i)},${getY(d.value)}`).join(' ');
  const areaPath = `M ${getX(0)},${padY + plotH} L ${data
    .map((d, i) => `${getX(i)},${getY(d.value)}`)
    .join(' L ')} L ${getX(data.length - 1)},${padY + plotH} Z`;

  const prevPoints =
    showComparison && data.some((d) => typeof d.previousValue === 'number')
      ? data.map((d, i) => `${getX(i)},${getY(d.previousValue ?? 0)}`).join(' ')
      : null;

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" />
            Current Period
          </span>
          {prevPoints ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-0.5 w-3 border-t-2 border-dashed border-accent" />
              Previous Period
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {showTable ? <TrendingUp className="h-3.5 w-3.5" /> : <Table2 className="h-3.5 w-3.5" />}
          <span>{showTable ? 'Chart View' : 'Table View'}</span>
        </button>
      </div>

      {showTable ? (
        <div className="max-h-56 overflow-auto rounded-lg border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Period</th>
                <th className="px-3 py-2 text-right font-semibold">Current</th>
                {prevPoints ? <th className="px-3 py-2 text-right font-semibold">Previous</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((row) => (
                <tr key={row.label} className="hover:bg-muted/30">
                  <td className="px-3 py-1.5 font-medium">{row.label}</td>
                  <td className="px-3 py-1.5 text-right font-mono">
                    {row.formattedValue ?? valueFormatter(row.value)}
                  </td>
                  {prevPoints ? (
                    <td className="px-3 py-1.5 text-right font-mono text-muted-foreground">
                      {row.formattedPrevious ?? valueFormatter(row.previousValue ?? 0)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          {activePoint ? (
            <div className="mb-1 flex flex-wrap items-center justify-between rounded-md border bg-muted/40 px-3 py-1 text-xs">
              <span className="font-semibold">{activePoint.label}</span>
              <span className="font-mono text-primary">
                {activePoint.formattedValue ?? valueFormatter(activePoint.value)}
              </span>
              {typeof activePoint.previousValue === 'number' && showComparison ? (
                <span className="font-mono text-muted-foreground">
                  Prev: {activePoint.formattedPrevious ?? valueFormatter(activePoint.previousValue)}
                </span>
              ) : null}
            </div>
          ) : null}
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full overflow-visible"
            role="img"
            aria-label={ariaLabel}
          >
            <defs>
              <linearGradient id="orbitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.35" />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padY + plotH * (1 - t);
              return (
                <line
                  key={t}
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="hsl(var(--border))"
                  strokeDasharray="3 3"
                />
              );
            })}
            <path d={areaPath} fill="url(#orbitAreaGrad)" />
            {prevPoints ? (
              <polyline
                fill="none"
                stroke="hsl(var(--accent))"
                strokeWidth="2"
                strokeDasharray="5 4"
                points={prevPoints}
              />
            ) : null}
            <polyline
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={currentPoints}
            />
            {data.map((d, idx) => {
              const cx = getX(idx);
              const cy = getY(d.value);
              return (
                <g key={d.label}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    fill="hsl(var(--primary))"
                    stroke="hsl(var(--card))"
                    strokeWidth="1.5"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                  {data.length <= 12 || idx % Math.ceil(data.length / 8) === 0 ? (
                    <text
                      x={cx}
                      y={height - 2}
                      textAnchor="middle"
                      fontSize="10"
                      fill="hsl(var(--muted-foreground))"
                    >
                      {d.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  formattedValue: string;
  colorClass?: string;
  strokeColor?: string;
}

export interface DonutBreakdownChartProps {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  ariaLabel?: string;
}

const DEFAULT_STROKES = ['#8B5CF6', '#FF7849', '#22C55E', '#3B82F6', '#F59E0B', '#EC4899'];

export function DonutBreakdownChart({
  slices,
  centerLabel,
  centerValue,
  ariaLabel = 'Distribution donut chart',
}: DonutBreakdownChartProps) {
  const total = Math.max(
    slices.reduce((sum, s) => sum + Math.max(0, s.value), 0),
    0
  );
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={ariaLabel}>
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth="16"
          />
          {total > 0
            ? slices.map((slice, idx) => {
                const pct = Math.max(0, slice.value) / total;
                const dash = pct * circumference;
                const dashArray = `${dash} ${circumference - dash}`;
                const dashOffset = -offset;
                offset += dash;
                return (
                  <circle
                    key={slice.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={slice.strokeColor ?? DEFAULT_STROKES[idx % DEFAULT_STROKES.length]}
                    strokeWidth="16"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                  />
                );
              })
            : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {centerLabel}
          </span>
          <span className="font-heading text-sm font-bold text-foreground">{centerValue}</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {slices.map((slice, idx) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          const color = slice.strokeColor ?? DEFAULT_STROKES[idx % DEFAULT_STROKES.length];
          return (
            <div key={slice.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                <span className="font-medium text-foreground">{slice.label}</span>
              </div>
              <span className="font-mono text-muted-foreground">
                {pct}% · {slice.formattedValue}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface HeatmapCell {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  hour: number; // 0..23
  orders: number;
  revenuePaise: number;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function PeakHourHeatmap({
  cells,
  onSelectCell,
}: {
  cells: HeatmapCell[];
  onSelectCell?: (cell: HeatmapCell) => void;
}) {
  const maxOrders = Math.max(...cells.map((c) => c.orders), 1);
  const cellMap = new Map(cells.map((c) => [`${c.dayIndex}-${c.hour}`, c]));

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[600px] space-y-1.5">
        <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-muted-foreground">
          <span />
          {Array.from({ length: 24 }).map((_, h) => (
            <span key={h} className="text-center">
              {h % 3 === 0 ? `${h}h` : ''}
            </span>
          ))}
        </div>
        {DAY_LABELS.map((dayLabel, dayIdx) => (
          <div key={dayLabel} className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] items-center gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">{dayLabel}</span>
            {Array.from({ length: 24 }).map((_, hour) => {
              const cell = cellMap.get(`${dayIdx}-${hour}`) ?? {
                dayIndex: dayIdx,
                hour,
                orders: 0,
                revenuePaise: 0,
              };
              const ratio = cell.orders / maxOrders;
              const bgStyle =
                cell.orders === 0
                  ? 'bg-muted/40'
                  : ratio > 0.75
                    ? 'bg-accent text-accent-foreground'
                    : ratio > 0.5
                      ? 'bg-primary text-primary-foreground'
                      : ratio > 0.25
                        ? 'bg-primary/60 text-foreground'
                        : 'bg-primary/25 text-foreground';
              return (
                <button
                  key={hour}
                  type="button"
                  onClick={() => onSelectCell?.(cell)}
                  title={`${dayLabel} ${String(hour).padStart(2, '0')}:00 — ${cell.orders} orders`}
                  aria-label={`${dayLabel} ${hour}:00, ${cell.orders} orders`}
                  className={cn(
                    'h-5 rounded-sm text-[9px] font-semibold transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    bgStyle
                  )}
                >
                  {cell.orders > 0 ? cell.orders : ''}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
