import * as React from 'react';
import { Clock } from 'lucide-react';
import {
  cn,
  computeElapsedMinutes,
  computeElapsedSeconds,
  evaluateKitchenDelayState,
  formatKitchenClockDuration,
} from '@restropilot/utils';

type TickListener = (nowMs: number) => void;
const listeners = new Set<TickListener>();
let sharedInterval: number | null = null;

function subscribeSecondClock(cb: TickListener): () => void {
  listeners.add(cb);
  if (sharedInterval === null && typeof window !== 'undefined') {
    sharedInterval = window.setInterval(() => {
      const now = Date.now();
      for (const listener of listeners) {
        listener(now);
      }
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && sharedInterval !== null) {
      window.clearInterval(sharedInterval);
      sharedInterval = null;
    }
  };
}

export function useKitchenClockNow(active = true): number {
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now());

  React.useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    return subscribeSecondClock(setNowMs);
  }, [active]);

  return nowMs;
}

export interface KitchenLiveTimerProps {
  acceptedAt: string;
  prepStartedAt?: string | null;
  stoppedAt?: string | null;
  expectedPrepMinutes: number;
  delayWarningMinutes?: number;
  urgentDelayMinutes?: number;
  isStopped?: boolean;
  large?: boolean;
  className?: string;
}

export function KitchenLiveTimer({
  acceptedAt,
  prepStartedAt,
  stoppedAt,
  expectedPrepMinutes,
  delayWarningMinutes = 12,
  urgentDelayMinutes = 20,
  isStopped = false,
  large = false,
  className,
}: KitchenLiveTimerProps) {
  const nowMs = useKitchenClockNow(!isStopped && !stoppedAt);
  const totalSeconds = computeElapsedSeconds(acceptedAt, nowMs, stoppedAt);
  const totalMinutes = computeElapsedMinutes(acceptedAt, nowMs, stoppedAt);
  const prepSeconds = prepStartedAt
    ? computeElapsedSeconds(prepStartedAt, nowMs, stoppedAt)
    : null;

  const delayState = evaluateKitchenDelayState(
    totalMinutes,
    expectedPrepMinutes,
    delayWarningMinutes,
    urgentDelayMinutes
  );

  const badgeClass = isStopped
    ? 'border-border bg-muted/60 text-muted-foreground'
    : delayState === 'DELAYED'
      ? 'border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-300'
      : delayState === 'WARNING'
        ? 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

  return (
    <div className={cn('inline-flex flex-col items-end gap-0.5', className)}>
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border font-mono font-bold tabular-nums',
          large ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs',
          badgeClass
        )}
        title={`Accepted elapsed timer (Target ${expectedPrepMinutes}m)`}
      >
        {!isStopped && delayState === 'DELAYED' ? (
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-red-500 motion-safe:animate-ping"
          />
        ) : (
          <Clock className={cn(large ? 'h-4 w-4' : 'h-3 w-3')} aria-hidden="true" />
        )}
        <span>{formatKitchenClockDuration(totalSeconds)}</span>
        {!isStopped && delayState === 'DELAYED' ? (
          <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider">
            Delayed
          </span>
        ) : null}
      </span>

      {prepSeconds !== null ? (
        <span className="font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
          Prep {formatKitchenClockDuration(prepSeconds)} / {expectedPrepMinutes}m
        </span>
      ) : (
        <span className="font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
          Target {expectedPrepMinutes}m
        </span>
      )}
    </div>
  );
}
