import * as React from 'react';
import { Bell, ChefHat, Globe, Receipt, ShieldCheck, Sparkles, Table2 } from 'lucide-react';
import { BrandLogo, StatusBadge, ThemePresetSwitcher, ThemeToggle } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import type { AuthLanguage, AuthPortalConfig } from '../types';

export interface AuthSplitLayoutProps {
  portal: AuthPortalConfig;
  title: string;
  description: string;
  children: React.ReactNode;
}

const HIGHLIGHTS = [
  { icon: Table2, label: 'Dining Sessions', text: 'One active session & PIN control per table' },
  { icon: ChefHat, label: 'Kitchen Sync', text: 'Order lifecycle validation & atomic ticketing' },
  { icon: Receipt, label: 'Menu & Pricing', text: 'Server-verified paise pricing & schedules' },
  { icon: Bell, label: 'Live Telemetry', text: 'Scoped realtime waiter & kitchen alerts' },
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
      {/* Left Orbit OS Atmospheric Split Panel */}
      {!isCompactMobile ? (
        <aside
          aria-label="RestroPilot Orbit OS overview"
          className="relative hidden w-full flex-col justify-between overflow-hidden bg-sidebar p-8 text-sidebar-foreground lg:flex lg:w-[46%] lg:p-12"
        >
          {/* Controlled orbital gradient glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full opacity-30 blur-3xl"
            style={{ background: 'radial-gradient(circle, hsl(var(--primary)), transparent 70%)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -right-20 h-96 w-96 rounded-full opacity-25 blur-3xl"
            style={{ background: 'radial-gradient(circle, hsl(var(--orbit-ember)), transparent 70%)' }}
          />

          <svg
            className="pointer-events-none absolute -bottom-16 -right-16 h-80 w-80 text-white/[0.06]"
            viewBox="0 0 220 220"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="110" cy="110" r="95" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="110" cy="110" r="70" stroke="currentColor" strokeWidth="1.2" strokeDasharray="5 5" />
            <circle cx="110" cy="110" r="42" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <BrandLogo inverted subtitle="Orbit Operating System" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-xs">
              <Sparkles className="h-3 w-3 text-orbit-ember" aria-hidden="true" />
              {portal.portalLabel}
            </span>
          </div>

          <div className="relative z-10 my-auto space-y-6 py-8">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-primary-accent">
                RestroPilot Orbit OS
              </p>
              <h2 className="font-heading text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-4xl">
                Every table, dish, and order.
                <br />
                <span className="bg-gradient-to-r from-primary-accent via-white to-orbit-ember bg-clip-text text-transparent">
                  Unified in real time.
                </span>
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-slate-300/85">
                Multi-tenant hospitality software connecting QR self-ordering, live service operations, and tenant-scoped RBAC.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {HIGHLIGHTS.map(({ icon: Icon, label, text }) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 transition-colors hover:border-white/20 hover:bg-white/[0.08]"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-primary-accent">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300/80">{text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-300/80">
            <span className="font-heading font-semibold tracking-wide text-white">
              Scan. Order. Serve. Pay.
            </span>
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Tenant Isolated RLS
            </span>
          </div>
        </aside>
      ) : null}

      {/* Right Authentication Form Surface */}
      <main
        className={cn(
          'orbit-surface flex flex-1 flex-col justify-between p-4 sm:p-8 lg:p-12',
          isHighContrast && 'bg-card'
        )}
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2">
          <div className={cn('flex items-center gap-2', !isCompactMobile && 'lg:hidden')}>
            <BrandLogo subtitle={portal.portalLabel} />
          </div>
          <div className="hidden lg:block" />

          <div className="flex items-center gap-2">
            <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-2.5 text-xs text-muted-foreground shadow-subtle">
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
            <ThemePresetSwitcher />
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-8">
          <div className="mb-6 space-y-2.5">
            <StatusBadge
              label={portal.portalLabel}
              tone={portal.variant === 'super-admin' ? 'info' : 'emerald'}
            />
            <h1
              className={cn(
                'font-heading font-extrabold tracking-tight text-foreground',
                isHighContrast ? 'text-3xl' : 'text-2xl sm:text-3xl'
              )}
            >
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-elevated sm:p-7">
            {children}
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            {portal.adminContactHint ??
              'Need workspace access? Contact your restaurant administrator to provision your staff account.'}
          </p>
        </div>

        <footer className="mx-auto flex w-full max-w-md items-center justify-between border-t border-border/70 pt-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Protected Supabase Auth &amp; PKCE
          </span>
          <span className="font-mono">Orbit OS</span>
        </footer>
      </main>
    </div>
  );
}
