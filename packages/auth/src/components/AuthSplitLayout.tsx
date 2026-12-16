import * as React from 'react';
import { Bell, ChefHat, Globe, Receipt, ShieldCheck, Table2 } from 'lucide-react';
import { BrandLogo, StatusBadge, ThemeToggle } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import type { AuthLanguage, AuthPortalConfig } from '../types';

export interface AuthSplitLayoutProps {
  portal: AuthPortalConfig;
  title: string;
  description: string;
  children: React.ReactNode;
}

const HIGHLIGHTS = [
  { icon: Table2, label: 'Tables', text: 'One active dining session per table' },
  { icon: ChefHat, label: 'Kitchen', text: 'Real-time confirmed KOT dispatch' },
  { icon: Receipt, label: 'Billing', text: 'Consolidated invoices & direct UPI QR' },
  { icon: Bell, label: 'Notifications', text: 'Synced waiter & kitchen alerts' },
] as const;

const LANGUAGE_LABELS: Record<AuthLanguage, string> = {
  en: 'English',
  gu: 'ગુજરાતી',
  hi: 'हिन्दी',
};

export function AuthSplitLayout({ portal, title, description, children }: AuthSplitLayoutProps) {
  const [language, setLanguage] = React.useState<AuthLanguage>('en');
  const isCompactMobile = portal.variant === 'waiter';
  const isHighContrast = portal.variant === 'kitchen';

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground lg:flex-row">
      {/* Left Emerald Brand Panel (Desktop / Tablet Split) */}
      {!isCompactMobile ? (
        <aside
          aria-label="RestroPilot overview"
          className="relative hidden w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#082C24] via-[#0B3B2E] to-[#14532D] p-8 text-white lg:flex lg:w-[46%] lg:p-12"
        >
          {/* Subtle restaurant-inspired SVG pattern */}
          <svg
            className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 text-emerald-400/10"
            viewBox="0 0 200 200"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="100" cy="100" r="88" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="64" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
            <path d="M40 128C40 94.863 66.863 68 100 68C133.137 68 160 94.863 160 128" stroke="currentColor" strokeWidth="2" />
            <path d="M28 142H172" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <BrandLogo inverted subtitle="Service in Sync" />
            <span className="rounded-full border border-emerald-400/30 bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-300">
              {portal.portalLabel}
            </span>
          </div>

          <div className="relative z-10 my-auto space-y-6 py-8">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                RestroPilot — Service in Sync
              </p>
              <h2 className="font-heading text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
                Great service.
                <br />
                <span className="text-primary-accent">Perfectly in sync.</span>
              </h2>
              <p className="max-w-md text-sm text-emerald-100/80">
                Multi-tenant restaurant operations connecting table sessions, kitchen tickets, and verified settlements.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {HIGHLIGHTS.map(({ icon: Icon, label, text }) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-white/5 p-3.5 transition-colors hover:bg-white/10"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-primary-accent">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{label}</span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-100/80">{text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-emerald-200/80">
            <span className="font-heading font-semibold tracking-wide text-white">
              Scan. Order. Serve. Pay.
            </span>
            <span>Multi-Tenant SaaS</span>
          </div>
        </aside>
      ) : null}

      {/* Right Authentication Form Panel */}
      <main
        className={cn(
          'flex flex-1 flex-col justify-between p-4 sm:p-8 lg:p-12',
          isHighContrast && 'bg-card'
        )}
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
          <div className={cn('flex items-center gap-2', !isCompactMobile && 'lg:hidden')}>
            <BrandLogo subtitle={portal.portalLabel} />
          </div>
          <div className="hidden lg:block" />

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-xs text-muted-foreground shadow-subtle">
              <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <select
                aria-label="Interface language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AuthLanguage)}
                className="bg-transparent font-medium text-foreground outline-none"
              >
                {(Object.keys(LANGUAGE_LABELS) as AuthLanguage[]).map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </label>
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-8">
          <div className="mb-6 space-y-2">
            <StatusBadge label={portal.portalLabel} tone={portal.variant === 'super-admin' ? 'info' : 'emerald'} />
            <h1
              className={cn(
                'font-heading font-bold tracking-tight text-foreground',
                isHighContrast ? 'text-3xl' : 'text-2xl sm:text-3xl'
              )}
            >
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>

          <div className="rounded-2xl border bg-card p-6 shadow-subtle sm:p-7">{children}</div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            {portal.adminContactHint ??
              'Need workspace access? Contact your restaurant administrator to provision your staff account.'}
          </p>
        </div>

        <footer className="mx-auto flex w-full max-w-md items-center justify-between border-t pt-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Secure Supabase Authentication
          </span>
          <span>RestroPilot</span>
        </footer>
      </main>
    </div>
  );
}
