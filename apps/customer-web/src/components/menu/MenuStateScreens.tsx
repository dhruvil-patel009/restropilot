import {
  AlertTriangle,
  Clock,
  PauseCircle,
  RefreshCw,
  Store,
  WifiOff,
} from 'lucide-react';
import type { CustomerMenuLanguage, PublicMenuStatus } from '@restropilot/types';
import { Card, CardContent, SkeletonLoader, ThemeToggle } from '@restropilot/ui';
import { getCustomerUiMessages } from '../../i18n/messages';

export function QrLoadingScreen() {
  return (
    <main
      className="min-h-screen bg-[#FAF8F5] px-4 py-10 dark:bg-background"
      aria-label="Validating table QR code"
    >
      <div className="mx-auto max-w-lg space-y-5">
        <div className="flex items-center justify-between">
          <div className="h-7 w-40 animate-pulse rounded-full bg-emerald-950/10 dark:bg-muted" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-emerald-950/10 dark:bg-muted" />
        </div>
        <SkeletonLoader className="h-44 rounded-3xl" lines={4} />
        <SkeletonLoader className="h-12 rounded-2xl" lines={1} />
        <div className="grid gap-3 sm:grid-cols-2">
          <SkeletonLoader className="h-36 rounded-2xl" lines={3} />
          <SkeletonLoader className="h-36 rounded-2xl" lines={3} />
        </div>
      </div>
    </main>
  );
}

export function PublicMenuStatusScreen({
  status,
  message,
  language = 'en',
  isNetworkFailure = false,
  onRetry,
}: {
  status: PublicMenuStatus;
  message: string;
  language?: CustomerMenuLanguage;
  isNetworkFailure?: boolean;
  onRetry: () => void;
}) {
  const t = getCustomerUiMessages(language);

  const meta = isNetworkFailure
    ? {
        title: 'Connection Interrupted',
        icon: <WifiOff className="h-7 w-7" aria-hidden="true" />,
      }
    : status === 'RATE_LIMITED'
      ? {
          title: 'Please Wait a Moment',
          icon: <Clock className="h-7 w-7" aria-hidden="true" />,
        }
      : status === 'REGENERATED'
        ? {
            title: 'Updated QR Card Required',
            icon: <RefreshCw className="h-7 w-7" aria-hidden="true" />,
          }
        : status === 'MENU_DISABLED' || status === 'INACTIVE_RESTAURANT'
          ? {
              title: 'Restaurant Menu Unavailable',
              icon: <Store className="h-7 w-7" aria-hidden="true" />,
            }
          : status === 'INACTIVE_QR' || status === 'INACTIVE_TABLE'
            ? {
                title: 'Table QR Currently Paused',
                icon: <PauseCircle className="h-7 w-7" aria-hidden="true" />,
              }
            : {
                title: 'Invalid QR Code',
                icon: <AlertTriangle className="h-7 w-7" aria-hidden="true" />,
              };

  return (
    <main className="min-h-screen bg-[#FAF8F5] px-4 py-10 text-foreground dark:bg-background">
      <div className="mx-auto max-w-md space-y-5">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>

        <Card className="border-amber-200/80 shadow-elevated dark:border-amber-900/50">
          <CardContent className="pt-8 pb-8 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              {meta.icon}
            </div>

            <div className="space-y-2">
              <h1 className="font-heading text-xl font-bold">{meta.title}</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
            </div>

            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border bg-background px-5 py-2.5 text-sm font-semibold transition-colors hover:border-primary"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t.retryAction}
            </button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
