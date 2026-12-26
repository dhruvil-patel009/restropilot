import { CheckCircle2, Flame, RefreshCw } from 'lucide-react';
import type { PublicFoodReadyOrderEntry } from '@restropilot/types';
import { cn } from '@restropilot/utils';
import { StatusBadge } from '../StatusBadge';

export interface FoodReadyBoardViewProps {
  restaurantName: string;
  logoUrl?: string | null;
  primaryColor?: string;
  orders: readonly PublicFoodReadyOrderEntry[];
  isRealtimeConnected?: boolean;
  fetchedAt?: string;
  onRefresh?: () => void;
  isPreviewBanner?: boolean;
  className?: string;
}

/**
 * Restricted Customer-Facing Waiting-Area Food Ready Display.
 * Renders STRICTLY public order references & PREPARING/READY columns — zero customer names,
 * item lists, table numbers, or staff PII.
 */
export function FoodReadyBoardView({
  restaurantName,
  logoUrl,
  primaryColor = '#8B5CF6',
  orders,
  isRealtimeConnected = false,
  fetchedAt,
  onRefresh,
  isPreviewBanner = false,
  className,
}: FoodReadyBoardViewProps) {
  const preparingOrders = orders.filter((o) => o.status === 'PREPARING');
  const readyOrders = orders.filter((o) => o.status === 'READY');

  return (
    <div className={cn('orbit-surface min-h-screen bg-background text-foreground', className)}>
      <header className="border-b border-border/80 bg-sidebar px-6 py-4 text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={restaurantName}
                className="h-11 w-11 rounded-xl border border-white/20 bg-white object-cover"
              />
            ) : (
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl font-heading text-lg font-extrabold text-white"
                style={{ backgroundColor: primaryColor }}
              >
                {restaurantName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="font-heading text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {restaurantName}
              </h1>
              <p className="text-xs font-medium text-slate-300">
                Live Order Preparation & Pickup Board
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isPreviewBanner ? (
              <StatusBadge label="Management Preview" tone="warning" dot={false} />
            ) : null}
            <StatusBadge
              label={isRealtimeConnected ? 'Live Sync Connected' : 'Auto Refresh Active'}
              tone={isRealtimeConnected ? 'emerald' : 'info'}
              pulse={isRealtimeConnected}
            />
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                aria-label="Refresh pickup status"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 p-6 md:grid-cols-2">
        {/* Column 1: Preparing */}
        <section
          aria-label="Preparing Orders"
          className="flex flex-col rounded-3xl border-2 border-primary/35 bg-card/85 p-6 shadow-subtle"
        >
          <div className="mb-5 flex items-center justify-between border-b border-border/60 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-heading text-2xl font-extrabold text-foreground">Preparing</h2>
                <p className="text-xs text-muted-foreground">Currently cooking in kitchen</p>
              </div>
            </div>
            <span className="rounded-full bg-primary/15 px-3.5 py-1 font-mono text-lg font-extrabold text-primary tabular-nums">
              {preparingOrders.length}
            </span>
          </div>

          {preparingOrders.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-12 text-center text-sm text-muted-foreground">
              No orders currently in preparation queue.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {preparingOrders.map((o) => (
                <div
                  key={o.orderNumber}
                  className="animate-orbit-enter flex items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 px-4 py-5 font-mono text-xl font-extrabold text-foreground tabular-nums"
                >
                  {o.orderNumber}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Column 2: Ready */}
        <section
          aria-label="Ready Orders"
          className="flex flex-col rounded-3xl border-2 border-emerald-500/45 bg-card/85 p-6 shadow-subtle"
        >
          <div className="mb-5 flex items-center justify-between border-b border-border/60 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-heading text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  Ready
                </h2>
                <p className="text-xs text-muted-foreground">Prepared and ready for pickup/service</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3.5 py-1 font-mono text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {readyOrders.length}
            </span>
          </div>

          {readyOrders.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-12 text-center text-sm text-muted-foreground">
              Completed order numbers will appear here as soon as ready.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {readyOrders.map((o) => (
                <div
                  key={o.orderNumber}
                  className="animate-orbit-enter flex items-center justify-center rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/15 px-4 py-6 font-mono text-2xl font-extrabold text-emerald-700 shadow-sm dark:text-emerald-300 tabular-nums"
                >
                  {o.orderNumber}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {fetchedAt ? (
        <footer className="pb-6 text-center font-mono text-[11px] text-muted-foreground">
          Last synced {new Date(fetchedAt).toLocaleTimeString()} · Public Order Status Display Only
        </footer>
      ) : null}
    </div>
  );
}
