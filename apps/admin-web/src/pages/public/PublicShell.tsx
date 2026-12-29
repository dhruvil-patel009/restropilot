import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { BrandLogo, Button, ThemeToggle } from '@restropilot/ui';
import { cn } from '@restropilot/utils';
import { getPublicEnvBadge } from './releaseMetadata';

const NAV_LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/downloads', label: 'Downloads' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/demo', label: 'Live Demo' },
  { to: '/about', label: 'About' },
] as const;

export function PublicShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const envBadge = getPublicEnvBadge();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {envBadge ? (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-300">
          {envBadge} ENVIRONMENT — Not for live production customer transactions
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:outline-none">
            <BrandLogo subtitle="Orbit OS 2.0" />
          </Link>

          <nav aria-label="Public navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary/12 text-primary'
                      : 'text-muted-foreground hover:bg-card hover:text-foreground'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/login" className="hidden sm:inline-flex">
              <Button size="sm" className="gap-1.5 font-semibold">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <div className="border-t border-border bg-card px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                >
                  {item.label}
                </Link>
              ))}
              <Link to="/login" onClick={() => setMobileOpen(false)} className="mt-2">
                <Button className="w-full">Get Started / Sign In</Button>
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      <main>{children}</main>

      <footer className="border-t border-border bg-card/50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3 md:col-span-2">
              <BrandLogo subtitle="The Future of Restaurant Management" />
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                RestroPilot Orbit OS 2.0 unifies Customer QR Ordering, Kitchen Display, Smart POS, GST &amp; Direct UPI Billing, Inventory &amp; Recipes, Business Intelligence, Windows Desktop, and Android Mobile.
              </p>
              <p className="text-xs font-semibold text-foreground">
                A Product by Dhruvil Patel · Target Release V1.0.0
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-foreground">Product</p>
              <div className="flex flex-col gap-1.5 text-muted-foreground">
                <Link to="/features" className="hover:text-foreground">Features</Link>
                <Link to="/how-it-works" className="hover:text-foreground">How It Works</Link>
                <Link to="/downloads" className="hover:text-foreground">Download Center</Link>
                <Link to="/pricing" className="hover:text-foreground">Plans</Link>
                <Link to="/demo" className="hover:text-foreground">Interactive Demo</Link>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-foreground">Company &amp; Legal</p>
              <div className="flex flex-col gap-1.5 text-muted-foreground">
                <Link to="/about" className="hover:text-foreground">About RestroPilot</Link>
                <Link to="/contact" className="hover:text-foreground">Contact &amp; Support</Link>
                <Link to="/changelog" className="hover:text-foreground">Changelog</Link>
                <Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link>
                <Link to="/terms" className="hover:text-foreground">Terms of Service</Link>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-border pt-6 text-[11px] text-muted-foreground sm:flex-row">
            <span>© 2026 RestroPilot · A Product by Dhruvil Patel</span>
            <span className="font-mono">Orbit OS 2.0 · Release Candidate V1.0.0</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
