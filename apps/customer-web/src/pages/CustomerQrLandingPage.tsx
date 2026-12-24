import * as React from 'react';
import {
  AlertTriangle,
  Clock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import type { PublicQrResolutionResult } from '@restropilot/types';
import { Card, CardContent, SkeletonLoader, ThemeToggle } from '@restropilot/ui';
import { resolvePublicQrToken } from '../services/qrResolutionService';

export function CustomerQrLandingPage() {
  const { token = '' } = useParams<{ token?: string }>();
  const [state, setState] = React.useState<{
    loading: boolean;
    result: PublicQrResolutionResult | null;
  }>({ loading: true, result: null });

  const load = React.useCallback(async () => {
    setState({ loading: true, result: null });
    const resolved = await resolvePublicQrToken(token);
    setState({ loading: false, result: resolved });
  }, [token]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (state.loading) {
    return (
      <main className="min-h-screen bg-background px-4 py-12">
        <div className="mx-auto max-w-md space-y-4">
          <SkeletonLoader className="h-44 rounded-2xl" />
          <SkeletonLoader className="h-32 rounded-2xl" />
        </div>
      </main>
    );
  }

  const result = state.result;
  if (!result || result.status !== 'VALID' || !result.restaurant || !result.table) {
    const isRateLimited = result?.status === 'RATE_LIMITED';
    const isRegenerated = result?.status === 'REGENERATED';
    return (
      <main className="min-h-screen bg-background px-4 py-10 text-foreground">
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex justify-end">
            <ThemeToggle />
          </div>

          <Card className="border-amber-200 dark:border-amber-900/60">
            <CardContent className="pt-8 pb-8 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                {isRateLimited ? (
                  <Clock className="h-7 w-7" aria-hidden="true" />
                ) : isRegenerated ? (
                  <RefreshCw className="h-7 w-7" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-7 w-7" aria-hidden="true" />
                )}
              </div>

              <div className="space-y-1.5">
                <h1 className="font-heading text-xl font-bold">
                  {isRateLimited
                    ? 'Please Wait a Moment'
                    : isRegenerated
                      ? 'Updated QR Card Required'
                      : 'Table QR Not Active'}
                </h1>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {result?.message ??
                    'We could not verify this table QR code. Please request assistance from staff.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-2 rounded-xl border bg-background px-4 py-2 text-xs font-semibold hover:border-primary"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Try Again
              </button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  const { restaurant, table } = result;

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Verified Table Check-In
          </span>
          <ThemeToggle />
        </div>

        {/* Branded Hero Welcome Card */}
        <section
          className="relative overflow-hidden rounded-3xl p-6 text-white shadow-elevated"
          style={{
            background: `linear-gradient(135deg, ${restaurant.primaryColor}, ${restaurant.accentColor})`,
          }}
        >
          <div className="flex flex-col items-center text-center space-y-3">
            {restaurant.logoUrl ? (
              <img
                src={restaurant.logoUrl}
                alt={`${restaurant.publicName} logo`}
                className="h-16 w-16 rounded-2xl border-2 border-white/40 bg-white object-cover shadow"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/30 bg-white/15 font-heading text-xl font-bold backdrop-blur-sm">
                {restaurant.publicName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
                Welcome to
              </p>
              <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
                {restaurant.publicName}
              </h1>
              {restaurant.tagline ? (
                <p className="text-sm text-white/90">{restaurant.tagline}</p>
              ) : null}
            </div>
          </div>
        </section>

        {/* Verified Table Identification Card (public display metadata only) */}
        <Card>
          <CardContent className="pt-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Seated At Your Table
            </div>

            <div>
              <h2 className="font-heading text-xl font-bold text-foreground">
                {table.displayName}
              </h2>
              {(table.floorName || table.sectionName) ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {[table.floorName, table.sectionName].filter(Boolean).join(' · ')}
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-dashed bg-muted/40 p-4 space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-heading text-sm font-bold text-foreground">
                Customer Digital Menu Ready for Day 9
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Your table QR token has been authenticated safely. Interactive menu browsing,
                variant customization, and self-ordering activate cleanly in the upcoming release.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
